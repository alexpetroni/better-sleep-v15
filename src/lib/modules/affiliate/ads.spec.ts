import { describe, expect, it } from 'vitest';
import { isAffiliateUrl, placeAds, rankAds, splitHtmlForAd, type AdCandidate } from './ads.ts';

function candidate(slug: string, tags: string[], name = slug): AdCandidate {
	return { slug, name, tags };
}

describe('rankAds', () => {
	it('keeps only products sharing at least one tag with the article', () => {
		const ranked = rankAds(
			[candidate('mag', ['magneziu']), candidate('mel', ['melatonina'])],
			['magneziu', 'stres'],
			3
		);
		expect(ranked.map((c) => c.slug)).toEqual(['mag']);
	});

	it('orders by tag overlap, then by name, and honours the limit', () => {
		const ranked = rankAds(
			[
				candidate('one', ['stres'], 'Zeta'),
				candidate('two', ['stres', 'magneziu'], 'Beta'),
				candidate('three', ['stres'], 'Alfa'),
				candidate('four', ['stres', 'magneziu', 'somn-profund'], 'Gama')
			],
			['stres', 'magneziu', 'somn-profund'],
			3
		);
		expect(ranked.map((c) => c.slug)).toEqual(['four', 'two', 'three']);
	});

	it('returns nothing for an untagged article', () => {
		expect(rankAds([candidate('mag', ['magneziu'])], [], 3)).toEqual([]);
	});
});

describe('splitHtmlForAd', () => {
	it('splits before the middle h2 so the ad sits between sections', () => {
		const html = '<p>intro</p><h2>A</h2><p>a</p><h2>B</h2><p>b</p><h2>C</h2><p>c</p><h2>D</h2>';
		const split = splitHtmlForAd(html);
		expect(split).not.toBeNull();
		expect(split?.before).toBe('<p>intro</p><h2>A</h2><p>a</p><h2>B</h2><p>b</p>');
		expect(split?.after).toBe('<h2>C</h2><p>c</p><h2>D</h2>');
	});

	it('does not split an article with fewer than two sections', () => {
		expect(splitHtmlForAd('<p>only</p><h2 id="x">A</h2><p>a</p>')).toBeNull();
		expect(splitHtmlForAd('<p>no headings</p>')).toBeNull();
	});

	it('matches h2 tags with attributes but never h2-lookalikes', () => {
		const html = '<p>x</p><h2 id="a">A</h2><p>&lt;h2&gt;</p><h2 id="b">B</h2>';
		expect(splitHtmlForAd(html)?.after).toBe('<h2 id="b">B</h2>');
	});
});

describe('placeAds', () => {
	const ads = ['a', 'b', 'c', 'd'];

	it('puts the best match inline and the rest at the end when the body splits', () => {
		expect(placeAds(ads, true, 3)).toEqual({ inline: 'a', end: ['b', 'c', 'd'] });
	});

	it('puts everything at the end when the body does not split', () => {
		expect(placeAds(ads, false, 3)).toEqual({ inline: null, end: ['a', 'b', 'c'] });
	});

	it('is empty without matches', () => {
		expect(placeAds([], true, 3)).toEqual({ inline: null, end: [] });
	});
});

describe('isAffiliateUrl', () => {
	it('accepts absolute http(s) URLs only', () => {
		expect(isAffiliateUrl('https://zenyth.ro/produse/x/?ref=bettersleep')).toBe(true);
		expect(isAffiliateUrl('http://example.com')).toBe(true);
		expect(isAffiliateUrl('javascript:alert(1)')).toBe(false);
		expect(isAffiliateUrl('/magazin/x')).toBe(false);
		expect(isAffiliateUrl('')).toBe(false);
		expect(isAffiliateUrl('not a url')).toBe(false);
	});
});
