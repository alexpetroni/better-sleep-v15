import { getDb } from '$lib/db';
import { adQueryString, AD_LIMIT_MAX, normalizeAdRequest } from '$lib/modules/advertiser';
import { getAdvertiser, mockCatalog } from '$lib/modules/advertiser/server';
import { listArticles } from '$lib/modules/blog/server';
import { getSite } from '$lib/server/site';
import { parseTagList } from '$lib/util/tags';
import type { PageServerLoad } from './$types';

/**
 * The advertiser simulator (read-only, staff): every article with the tags
 * it sends and the 1–2 offers the advertiser answers — exactly what the
 * article page shows — plus a free-form request box and the tag vocabulary
 * shared by articles and the catalogue. It talks to the live provider
 * (`getAdvertiser`), so with ADVERTISER_PROVIDER=http it shows the real
 * network's answers.
 */
export const load = (async ({ url }) => {
	const site = getSite();
	const advertiser = getAdvertiser();
	const base = { exclude: site.adBlockedTags, publisher: site.domain };

	const rawTags = url.searchParams.get('tags') ?? '';
	const limitParam = Number(url.searchParams.get('limit'));
	const limit = limitParam === 1 ? 1 : AD_LIMIT_MAX;
	const manual = rawTags.trim()
		? await (async () => {
				const request = normalizeAdRequest({
					...base,
					tags: parseTagList(rawTags),
					limit,
					placement: 'admin/simulator'
				});
				return {
					request,
					path: `/api/advertiser/v1/ads?${adQueryString(request)}`,
					response: await advertiser.match(request)
				};
			})()
		: null;

	const articles = await listArticles({ db: getDb() });
	const rows = await Promise.all(
		articles.map(async (a) => {
			const request = normalizeAdRequest({
				...base,
				tags: a.tags,
				limit: AD_LIMIT_MAX,
				placement: `blog/${a.slug}`
			});
			const blocked = request.tags.some((t) => request.exclude.includes(t));
			const response = await advertiser.match(request);
			return {
				id: a.id,
				slug: a.slug,
				title: a.title,
				status: a.status,
				tags: request.tags,
				blocked,
				offers: response.offers
			};
		})
	);

	// Tag vocabulary: how many articles and catalogue products carry each tag.
	const vocabulary = new Map<string, { articles: number; products: number }>();
	const bump = (tag: string, key: 'articles' | 'products') => {
		const entry = vocabulary.get(tag) ?? { articles: 0, products: 0 };
		entry[key] += 1;
		vocabulary.set(tag, entry);
	};
	for (const r of rows) for (const t of r.tags) bump(t, 'articles');
	for (const p of mockCatalog.products) for (const t of p.tags) bump(t, 'products');

	return {
		providerKind: advertiser.kind,
		catalog: {
			advertiser: mockCatalog.advertiser.name,
			capturedAt: mockCatalog.capturedAt,
			products: mockCatalog.products.length
		},
		blockedTags: site.adBlockedTags,
		form: { tags: rawTags, limit },
		manual,
		rows,
		withOffers: rows.filter((r) => r.offers.length > 0).length,
		vocabulary: [...vocabulary]
			.map(([tag, counts]) => ({ tag, ...counts }))
			.sort(
				(a, b) => b.articles - a.articles || b.products - a.products || a.tag.localeCompare(b.tag)
			)
	};
}) satisfies PageServerLoad;
