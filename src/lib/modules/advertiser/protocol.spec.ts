import { describe, expect, it } from 'vitest';
import {
	AD_LIMIT_MAX,
	adQueryString,
	normalizeAdRequest,
	parseAdQuery,
	parseAdResponse
} from './protocol.ts';

describe('advertiser protocol v1', () => {
	it('parses and normalises query parameters, never throwing', () => {
		const req = parseAdQuery(
			new URLSearchParams('tags=Magneziu, STRES,magneziu&exclude=Sarcină&limit=9&placement=blog/x')
		);
		expect(req).toEqual({
			tags: ['magneziu', 'stres'],
			exclude: ['sarcina'],
			limit: AD_LIMIT_MAX,
			placement: 'blog/x',
			publisher: ''
		});
		expect(parseAdQuery(new URLSearchParams('limit=abc')).limit).toBe(AD_LIMIT_MAX);
		expect(parseAdQuery(new URLSearchParams('limit=1')).limit).toBe(1);
		expect(parseAdQuery(new URLSearchParams('limit=0')).limit).toBe(AD_LIMIT_MAX);
		expect(parseAdQuery(new URLSearchParams('')).tags).toEqual([]);
	});

	it('round-trips a request through the query string', () => {
		const req = normalizeAdRequest({
			tags: ['magneziu', 'adormire'],
			exclude: ['copii'],
			limit: 1,
			placement: 'blog/a b',
			publisher: 'site.example'
		});
		expect(parseAdQuery(new URLSearchParams(adQueryString(req)))).toEqual(req);
	});

	const offer = {
		id: 'p1',
		name: 'Produs',
		url: 'https://shop.example/p1/',
		imageUrl: 'https://shop.example/p1.webp',
		blurb: 'Text',
		matchedTags: ['magneziu'],
		score: 1.5
	};
	const body = (offers: unknown[]) => ({
		version: 'v1',
		requestId: 'r1',
		advertiser: { id: 'shop', name: 'shop.example' },
		offers
	});

	it('accepts a well-formed response', () => {
		expect(parseAdResponse(body([offer]), 2)?.offers).toEqual([offer]);
	});

	it('rejects a malformed envelope', () => {
		expect(parseAdResponse(null, 2)).toBeNull();
		expect(parseAdResponse({ ...body([]), version: 'v2' }, 2)).toBeNull();
		expect(parseAdResponse({ ...body([]), offers: 'x' }, 2)).toBeNull();
	});

	it('drops unsafe or malformed offers and caps the count', () => {
		const parsed = parseAdResponse(
			body([
				{ ...offer, url: 'javascript:alert(1)' },
				{ ...offer, id: '' },
				{ ...offer, id: 'p2', imageUrl: 'data:image/png;base64,xx' },
				{ ...offer, id: 'p3' },
				{ ...offer, id: 'p4' }
			]),
			2
		);
		expect(parsed?.offers.map((o) => o.id)).toEqual(['p2', 'p3']);
		expect(parsed?.offers[0].imageUrl).toBeNull();
	});
});
