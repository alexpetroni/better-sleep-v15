/**
 * Affiliate ad placement — pure. The article page asks the service for the
 * products whose tags overlap the article's tags (`listAdsForTags`), this
 * file decides their order and where they go:
 *
 * - `rankAds`: overlap count first (more shared tags = more relevant), then
 *   name for a stable order; no overlap = not an ad for this article.
 * - `splitHtmlForAd`: the rendered body is cut before its middle `<h2>`, so
 *   the best match sits between two sections instead of interrupting a
 *   paragraph. Articles with fewer than two sections are not cut.
 * - `placeAds`: the best match goes inline when the body splits; the rest
 *   (or everything, when it does not) form the end-of-article strip.
 */

import { isHttpUrl } from '../../util/url.ts';

export interface AdCandidate {
	slug: string;
	name: string;
	tags: readonly string[];
}

export function rankAds<T extends AdCandidate>(
	candidates: readonly T[],
	articleTags: readonly string[],
	limit: number
): T[] {
	if (articleTags.length === 0 || limit <= 0) return [];
	const wanted = new Set(articleTags);
	return candidates
		.map((c) => ({ c, overlap: c.tags.filter((t) => wanted.has(t)).length }))
		.filter((x) => x.overlap > 0)
		.sort((a, b) => b.overlap - a.overlap || a.c.name.localeCompare(b.c.name, 'ro'))
		.slice(0, limit)
		.map((x) => x.c);
}

/** `<h2` followed by whitespace or `>` — never `<h20`, never escaped text. */
const H2_OPEN = /<h2[\s>]/g;

export function splitHtmlForAd(html: string): { before: string; after: string } | null {
	const starts = [...html.matchAll(H2_OPEN)].map((m) => m.index);
	if (starts.length < 2) return null;
	const at = starts[Math.floor(starts.length / 2)];
	return { before: html.slice(0, at), after: html.slice(at) };
}

export function placeAds<T>(
	ranked: readonly T[],
	bodySplits: boolean,
	endLimit: number
): { inline: T | null; end: T[] } {
	if (ranked.length === 0) return { inline: null, end: [] };
	if (!bodySplits) return { inline: null, end: ranked.slice(0, endLimit) };
	return { inline: ranked[0], end: ranked.slice(1, 1 + endLimit) };
}

/** An outbound link we are willing to render: absolute http(s) only. */
export const isAffiliateUrl = isHttpUrl;
