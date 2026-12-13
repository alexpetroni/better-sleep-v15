import { describe, expect, it, vi } from 'vitest';
import { createHttpAdvertiser } from './http-provider.ts';
import { createMockAdvertiser, mockCatalog } from './mock-provider.ts';
import { normalizeAdRequest } from './protocol.ts';
import { advertiserImageOrigin, selectAdvertiser } from './select.ts';

const request = normalizeAdRequest({
	tags: ['melatonina', 'adormire'],
	limit: 2,
	placement: 'blog/x',
	publisher: 'site.example'
});

describe('selectAdvertiser', () => {
	it('defaults to the mock', () => {
		expect(selectAdvertiser({})).toEqual({ kind: 'mock' });
		expect(selectAdvertiser({ ADVERTISER_PROVIDER: ' ' })).toEqual({ kind: 'mock' });
	});

	it('requires an absolute URL for http, and rejects unknown kinds', () => {
		expect(() => selectAdvertiser({ ADVERTISER_PROVIDER: 'http' })).toThrow(/ADVERTISER_API_URL/);
		expect(() =>
			selectAdvertiser({ ADVERTISER_PROVIDER: 'http', ADVERTISER_API_URL: '/api/advertiser' })
		).toThrow(/ADVERTISER_API_URL/);
		expect(() => selectAdvertiser({ ADVERTISER_PROVIDER: 'adsense' })).toThrow(/Unknown/);
		expect(
			selectAdvertiser({
				ADVERTISER_PROVIDER: 'http',
				ADVERTISER_API_URL: 'https://ads.example/api',
				ADVERTISER_API_KEY: 'k'
			})
		).toEqual({ kind: 'http', baseUrl: 'https://ads.example/api', apiKey: 'k' });
	});
});

describe('advertiserImageOrigin', () => {
	it('is the explicit origin, else the mock origin while the mock is live, else none', () => {
		expect(
			advertiserImageOrigin(
				{ ADVERTISER_IMAGE_ORIGIN: 'https://cdn.example/x' },
				'https://m.example'
			)
		).toBe('https://cdn.example');
		expect(advertiserImageOrigin({}, 'https://m.example/')).toBe('https://m.example');
		expect(advertiserImageOrigin({ ADVERTISER_PROVIDER: 'http' }, 'https://m.example')).toBeNull();
		expect(
			advertiserImageOrigin({ ADVERTISER_IMAGE_ORIGIN: 'none' }, 'https://m.example')
		).toBeNull();
	});
});

describe('mock advertiser', () => {
	it('answers from the vendored catalogue with 1–2 tracked offers', async () => {
		const res = await createMockAdvertiser().match(request);
		expect(res.version).toBe('v1');
		expect(res.advertiser.name).toBe(mockCatalog.advertiser.name);
		expect(res.offers.length).toBeGreaterThanOrEqual(1);
		expect(res.offers.length).toBeLessThanOrEqual(2);
		expect(res.offers[0].id).toBe('melatonin-3-mg');
		expect(new URL(res.offers[0].url).searchParams.get('utm_source')).toBe('site.example');
	});

	it('ships a well-formed catalogue: unique ids, normalised tags, http(s) links on one origin', () => {
		const ids = new Set<string>();
		for (const p of mockCatalog.products) {
			expect(ids.has(p.id), p.id).toBe(false);
			ids.add(p.id);
			expect(p.tags.length, p.id).toBeGreaterThan(0);
			for (const t of p.tags) expect(t, p.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
			expect(new URL(p.url).origin, p.id).toBe(mockCatalog.advertiser.origin);
			if (p.imageUrl) expect(new URL(p.imageUrl).origin, p.id).toBe(mockCatalog.advertiser.origin);
		}
	});
});

describe('http advertiser', () => {
	const body = {
		version: 'v1',
		requestId: 'r1',
		advertiser: { id: 'shop', name: 'shop.example' },
		offers: [
			{
				id: 'p1',
				name: 'P1',
				url: 'https://shop.example/p1',
				imageUrl: null,
				blurb: '',
				matchedTags: [],
				score: 1
			}
		]
	};

	it('calls {base}/v1/ads with the query and a bearer key, and returns the parsed body', async () => {
		const fetch = vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
		const adv = createHttpAdvertiser({
			baseUrl: 'https://ads.example/api/',
			apiKey: 'secret',
			fetch
		});
		const res = await adv.match(request);
		expect(res.offers.map((o) => o.id)).toEqual(['p1']);
		const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toMatch(
			/^https:\/\/ads\.example\/api\/v1\/ads\?tags=melatonina%2Cadormire&limit=2/
		);
		expect((init.headers as Record<string, string>).authorization).toBe('Bearer secret');
	});

	it('degrades to no offers on HTTP errors, malformed bodies and network failures', async () => {
		const log = vi.fn();
		const cases: Array<() => Promise<Response>> = [
			async () => new Response('nope', { status: 503 }),
			async () => new Response(JSON.stringify({ version: 'v9' }), { status: 200 }),
			async () => {
				throw new Error('ECONNREFUSED');
			}
		];
		for (const impl of cases) {
			const adv = createHttpAdvertiser({ baseUrl: 'https://ads.example', fetch: vi.fn(impl), log });
			expect((await adv.match(request)).offers).toEqual([]);
		}
		expect(log).toHaveBeenCalledTimes(3);
	});

	it('does not call the network for an untagged page', async () => {
		const fetch = vi.fn();
		const adv = createHttpAdvertiser({ baseUrl: 'https://ads.example', fetch });
		expect((await adv.match(normalizeAdRequest({ tags: [] }))).offers).toEqual([]);
		expect(fetch).not.toHaveBeenCalled();
	});
});
