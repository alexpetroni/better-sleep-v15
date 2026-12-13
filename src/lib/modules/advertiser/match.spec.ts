import { describe, expect, it } from 'vitest';
import { matchOffers, tagWeights, trackedUrl, type CatalogProduct } from './match.ts';
import { normalizeAdRequest } from './protocol.ts';

let rank = 0;
function product(id: string, tags: string[], over: Partial<CatalogProduct> = {}): CatalogProduct {
	return {
		id,
		name: id,
		family: id,
		url: `https://shop.example/produse/${id}/`,
		imageUrl: null,
		blurb: '',
		tags,
		inStock: true,
		rank: rank++,
		...over
	};
}

const req = (tags: string[], extra: Partial<Parameters<typeof normalizeAdRequest>[0]> = {}) =>
	normalizeAdRequest({ tags, limit: 2, publisher: 'site.example', placement: 'blog/x', ...extra });

// Five broad "stres" products, one melatonin product, one glycine product.
const CATALOG = [
	product('tonic-a', ['stres', 'energie']),
	product('tonic-b', ['stres', 'energie']),
	product('tonic-c', ['stres', 'adormire']),
	product('tonic-d', ['stres']),
	product('tonic-e', ['stres']),
	product('melatonin', ['melatonina', 'adormire', 'ritm-circadian']),
	product('glycine', ['glicina', 'adormire'])
];

describe('matchOffers', () => {
	it('returns nothing without tags or without any shared tag', () => {
		expect(matchOffers(CATALOG, req([]))).toEqual([]);
		expect(matchOffers(CATALOG, req(['altitudine']))).toEqual([]);
	});

	it('weights rare tags above broad ones (inverse catalogue frequency)', () => {
		const w = tagWeights(CATALOG);
		expect(w.get('melatonina')!).toBeGreaterThan(w.get('stres')!);
		const offers = matchOffers(CATALOG, req(['stres', 'melatonina']));
		expect(offers[0].id).toBe('melatonin');
		expect(offers[0].matchedTags).toEqual(['melatonina']);
	});

	it('returns at most `limit` offers, best first, with the matched tags', () => {
		const offers = matchOffers(CATALOG, req(['melatonina', 'adormire', 'glicina']));
		expect(offers.map((o) => o.id)).toEqual(['glycine', 'melatonin']);
		expect(offers[0].score).toBeGreaterThanOrEqual(offers[1].score);
		expect(matchOffers(CATALOG, req(['adormire'], { limit: 1 }))).toHaveLength(1);
	});

	it('drops a second offer scoring under half of the first', () => {
		const offers = matchOffers(CATALOG, req(['melatonina', 'ritm-circadian', 'stres']));
		expect(offers.map((o) => o.id)).toEqual(['melatonin']);
	});

	it('never returns two products of one family', () => {
		const catalog = [
			product('mel-3', ['melatonina'], { family: 'melatonina' }),
			product('mel-10', ['melatonina'], { family: 'melatonina' }),
			product('gly', ['melatonina'], { family: 'glicina' })
		];
		expect(matchOffers(catalog, req(['melatonina'])).map((o) => o.id)).toEqual(['mel-3', 'gly']);
	});

	it('honours brand safety: an excluded request tag blocks, an excluded product never shows', () => {
		expect(matchOffers(CATALOG, req(['adormire', 'sarcina'], { exclude: ['sarcina'] }))).toEqual(
			[]
		);
		const catalog = [product('kids', ['imunitate', 'copii']), product('adult', ['imunitate'])];
		const offers = matchOffers(catalog, req(['imunitate'], { exclude: ['copii'] }));
		expect(offers.map((o) => o.id)).toEqual(['adult']);
	});

	it('skips out-of-stock products', () => {
		const catalog = [
			product('gone', ['magneziu'], { inStock: false }),
			product('here', ['magneziu'])
		];
		expect(matchOffers(catalog, req(['magneziu'])).map((o) => o.id)).toEqual(['here']);
	});

	it('is deterministic: ties fall back to the shop rank', () => {
		const a = matchOffers(CATALOG, req(['energie']));
		const b = matchOffers(CATALOG, req(['energie']));
		expect(a).toEqual(b);
		expect(a.map((o) => o.id)).toEqual(['tonic-a', 'tonic-b']);
	});
});

describe('trackedUrl', () => {
	it('adds the publisher tracking parameters and keeps existing ones', () => {
		const url = new URL(
			trackedUrl('https://shop.example/p/?ref=1', {
				publisher: 'site.example',
				placement: 'blog/x'
			})
		);
		expect(url.searchParams.get('ref')).toBe('1');
		expect(url.searchParams.get('utm_source')).toBe('site.example');
		expect(url.searchParams.get('utm_medium')).toBe('affiliate');
		expect(url.searchParams.get('utm_content')).toBe('blog/x');
	});
});
