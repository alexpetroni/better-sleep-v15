import { describe, expect, it, vi } from 'vitest';

/**
 * The advertiser simulator page: per article the tags it sends and the 1–2
 * offers it gets (blocked topics flagged), a free-form request, and the tag
 * vocabulary. Articles are stubbed; the advertiser is the real mock.
 */
vi.mock('$env/dynamic/private', () => ({ env: { SITE_ID: 'sleep' } }));
vi.mock('$lib/db', () => ({ getDb: () => ({}) }));
vi.mock('$lib/modules/blog/server', () => ({
	listArticles: async () => [
		{
			id: 'a1',
			slug: 'melatonina',
			title: 'Melatonina',
			status: 'published',
			tags: ['melatonina', 'adormire']
		},
		{
			id: 'a2',
			slug: 'sarcina',
			title: 'Sarcina',
			status: 'published',
			tags: ['sarcina', 'adormire']
		},
		{ id: 'a3', slug: 'fara-taguri', title: 'Fără', status: 'draft', tags: [] }
	]
}));

import { load } from './+page.server.ts';

type LoadResult = Awaited<ReturnType<typeof load>>;

async function run(query = ''): Promise<LoadResult> {
	const url = new URL(`http://localhost/admin/advertiser${query}`);
	return (await load({ url } as Parameters<typeof load>[0])) as LoadResult;
}

describe('/admin/advertiser load', () => {
	it('shows 1–2 offers per article, flags blocked topics, sends nothing for untagged ones', async () => {
		const data = await run();
		expect(data.providerKind).toBe('mock');
		const bySlug = Object.fromEntries(data.rows.map((r) => [r.slug, r]));
		expect(bySlug.melatonina.offers[0]?.id).toBe('melatonin-3-mg');
		expect(bySlug.melatonina.offers.length).toBeLessThanOrEqual(2);
		expect(bySlug.sarcina).toMatchObject({ blocked: true, offers: [] });
		expect(bySlug['fara-taguri']).toMatchObject({ blocked: false, offers: [] });
		expect(data.withOffers).toBe(1);
		expect(data.manual).toBeNull();
	});

	it('answers a free-form request and shows the API path it maps to', async () => {
		const data = await run('?tags=Glicină,%20adormire&limit=1');
		expect(data.manual?.request.tags).toEqual(['glicina', 'adormire']);
		expect(data.manual?.request.limit).toBe(1);
		expect(data.manual?.path).toMatch(/^\/api\/advertiser\/v1\/ads\?tags=glicina%2Cadormire/);
		expect(data.manual?.response.offers.map((o) => o.id)).toEqual(['glicina-1000-mg-60-capsule']);
	});

	it('counts each tag across articles and catalogue products', async () => {
		const { vocabulary } = await run();
		const adormire = vocabulary.find((v) => v.tag === 'adormire');
		expect(adormire?.articles).toBe(2);
		expect(adormire?.products).toBeGreaterThan(0);
	});
});
