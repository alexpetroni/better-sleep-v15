import { error } from '@sveltejs/kit';
import { getDb } from '$lib/db';
import { normalizeAdRequest, type AdOffer } from '$lib/modules/advertiser';
import { getAdvertiser, getAdvertiserImageOrigin } from '$lib/modules/advertiser/server';
import {
	adBlurb,
	isAffiliateUrl,
	placeAds,
	splitHtmlForAd,
	type AffiliateAdData
} from '$lib/modules/affiliate';
import { getBySlug, renderArticleHtml } from '$lib/modules/blog/server';
import { getImageProvider, imgSources, imgUrl } from '$lib/modules/media/server';
import { canonicalUrl } from '$lib/seo';
import { getSite } from '$lib/server/site';
import type { PageServerLoad } from './$types';

/** The advertiser returns 1–2 offers per article: one inline, one at the end. */
const ADS_PER_ARTICLE = 2;

function toAdData(offer: AdOffer, merchant: string, imageOrigin: string | null): AffiliateAdData {
	// The packshot renders only from the one origin CSP img-src allows.
	const imageUrl =
		offer.imageUrl && imageOrigin && new URL(offer.imageUrl).origin === imageOrigin
			? offer.imageUrl
			: null;
	return {
		slug: offer.id,
		name: offer.name,
		blurb: adBlurb(offer.blurb),
		merchant,
		url: offer.url,
		cover: null,
		imageUrl
	};
}

export const load: PageServerLoad = async ({ params }) => {
	const site = getSite();
	// Published only, and only when tagged to a pillar this site activates —
	// the same predicate as the listing and the sitemap: drafts and
	// de-pillared articles 404 publicly.
	const found = await getBySlug({ db: getDb() }, params.slug, { pillarSlugs: site.pillars });
	if (!found) error(404);

	const { article, cover } = found;
	const html = await renderArticleHtml({ db: getDb() }, getImageProvider(), article.bodyMd);

	// Affiliate ads: the advertiser answers the article's tags with 1–2
	// offers (brand-safety tags excluded); the best goes between the two
	// middle sections, the other after the article. Never throws — a failing
	// advertiser means an article without ads.
	const response = await getAdvertiser().match(
		normalizeAdRequest({
			tags: article.tags,
			exclude: site.adBlockedTags,
			limit: ADS_PER_ARTICLE,
			placement: `blog/${article.slug}`,
			publisher: site.domain
		})
	);
	const imageOrigin = getAdvertiserImageOrigin();
	const offers = response.offers
		.filter((o) => isAffiliateUrl(o.url))
		.map((o) => toAdData(o, response.advertiser.name, imageOrigin));
	const split = offers.length > 0 ? splitHtmlForAd(html) : null;
	const ads = placeAds(offers, split !== null, ADS_PER_ARTICLE);
	const canonical = canonicalUrl(`/blog/${article.slug}`);
	const description = article.seoDescription || article.excerpt;
	// Fixed-size social card through imgproxy (og:image wants 1200×630).
	const ogImage = cover?.key
		? imgUrl(cover.key, { w: 1200, h: 630, fit: 'fill', format: 'jpg' })
		: null;

	const jsonLd: Record<string, unknown> = {
		'@context': 'https://schema.org',
		'@type': 'Article',
		headline: article.title,
		description,
		mainEntityOfPage: canonical,
		datePublished: article.publishedAt?.toISOString(),
		dateModified: article.updatedAt.toISOString(),
		...(ogImage ? { image: [ogImage] } : {}),
		author: { '@type': 'Organization', name: site.name },
		publisher: { '@type': 'Organization', name: site.name }
	};

	return {
		article: {
			title: article.title,
			excerpt: article.excerpt,
			publishedAt: article.publishedAt,
			seoTitle: article.seoTitle,
			seoDescription: article.seoDescription
		},
		// `body` is the whole article when no ad goes inline.
		body:
			ads.inline && split
				? { before: split.before, after: split.after }
				: { before: html, after: '' },
		inlineAd: ads.inline,
		endAds: ads.end,
		cover: cover?.key ? imgSources(cover, { w: 960 }) : null,
		canonical,
		ogImage,
		ogImageAlt: cover?.alt ?? '',
		jsonLd
	};
};
