/**
 * Affiliate ad placement — pure. The article page asks the advertiser
 * (`$lib/modules/advertiser`) for the offers matching the article's tags,
 * best first; this file decides where they go:
 *
 * - `splitHtmlForAd`: the rendered body is cut before its middle `<h2>`, so
 *   the best match sits between two sections instead of interrupting a
 *   paragraph. Articles with fewer than two sections are not cut.
 * - `placeAds`: the best match goes inline when the body splits; the rest
 *   (or everything, when it does not) form the end-of-article strip.
 */

import { isHttpUrl } from '../../util/url.ts';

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
