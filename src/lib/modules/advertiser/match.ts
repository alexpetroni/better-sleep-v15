import type { AdOffer, AdRequest } from './protocol.ts';

/**
 * The simulated advertiser's matching engine — pure, deterministic.
 *
 * 1. Brand safety: a request carrying an `exclude` tag gets nothing; a
 *    product carrying one is never a candidate. Out-of-stock products are
 *    never offered.
 * 2. Relevance: the sum, over the tags a product shares with the request,
 *    of the tag's inverse catalogue frequency `ln(1 + N / df)`, divided by
 *    the square root of the product's own tag count. A rare, specific tag
 *    (`melatonina`, in 2 products) outweighs a broad one (`energie`, in
 *    50), and a focused product beats a do-everything one that happens to
 *    list the same problems among twenty others.
 * 3. Ties: the shop's own listing order (`rank`, featured first), then id.
 * 4. Variety: never two products of one line (`family`), and the second
 *    offer must score at least `SECOND_OFFER_MIN_RATIO` of the first — a
 *    weak filler is worse than a single good ad.
 */

export interface CatalogProduct {
	id: string;
	name: string;
	family: string;
	url: string;
	imageUrl: string | null;
	blurb: string;
	tags: string[];
	inStock: boolean;
	rank: number;
}

export interface Catalog {
	capturedAt: string;
	advertiser: { id: string; name: string; origin: string };
	products: CatalogProduct[];
}

export const SECOND_OFFER_MIN_RATIO = 0.5;

/** Tag → inverse catalogue frequency weight. */
export function tagWeights(products: readonly CatalogProduct[]): Map<string, number> {
	const df = new Map<string, number>();
	for (const p of products) for (const t of p.tags) df.set(t, (df.get(t) ?? 0) + 1);
	const n = products.length;
	return new Map([...df].map(([t, count]) => [t, Math.log(1 + n / count)]));
}

/** The product link with the publisher's tracking parameters. */
export function trackedUrl(url: string, req: Pick<AdRequest, 'publisher' | 'placement'>): string {
	const u = new URL(url);
	if (req.publisher) u.searchParams.set('utm_source', req.publisher);
	u.searchParams.set('utm_medium', 'affiliate');
	if (req.placement) u.searchParams.set('utm_content', req.placement);
	return u.toString();
}

const round3 = (x: number) => Math.round(x * 1000) / 1000;

export function matchOffers(
	products: readonly CatalogProduct[],
	req: AdRequest,
	weights: Map<string, number> = tagWeights(products)
): AdOffer[] {
	const excluded = new Set(req.exclude);
	if (req.tags.length === 0 || req.tags.some((t) => excluded.has(t))) return [];
	const wanted = new Set(req.tags);

	const scored = products
		.filter((p) => p.inStock && !p.tags.some((t) => excluded.has(t)))
		.map((p) => {
			const matched = p.tags
				.filter((t) => wanted.has(t))
				.sort((a, b) => (weights.get(b) ?? 0) - (weights.get(a) ?? 0) || a.localeCompare(b));
			const score =
				matched.reduce((sum, t) => sum + (weights.get(t) ?? 0), 0) / Math.pow(p.tags.length, 0.25);
			return { p, matched, score };
		})
		.filter((x) => x.matched.length > 0)
		.sort((a, b) => b.score - a.score || a.p.rank - b.p.rank || a.p.id.localeCompare(b.p.id));

	const picked: typeof scored = [];
	for (const candidate of scored) {
		if (picked.length === req.limit) break;
		if (picked.length > 0) {
			if (candidate.score < picked[0].score * SECOND_OFFER_MIN_RATIO) break;
			if (picked.some((x) => x.p.family === candidate.p.family)) continue;
		}
		picked.push(candidate);
	}

	return picked.map(({ p, matched, score }) => ({
		id: p.id,
		name: p.name,
		url: trackedUrl(p.url, req),
		imageUrl: p.imageUrl,
		blurb: p.blurb,
		matchedTags: matched,
		score: round3(score)
	}));
}
