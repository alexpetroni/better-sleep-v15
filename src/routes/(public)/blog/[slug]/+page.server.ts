import { error } from '@sveltejs/kit';
import { getDb } from '$lib/db';
import { adBlurb, placeAds, splitHtmlForAd, type AffiliateAdData } from '$lib/modules/affiliate';
import { listAdsForTags, type AdProduct } from '$lib/modules/affiliate/server';
import { getBySlug, renderArticleHtml } from '$lib/modules/blog/server';
import { getImageProvider, imgSources, imgUrl } from '$lib/modules/media/server';
import { canonicalUrl } from '$lib/seo';
import { getSite } from '$lib/server/site';
import type { PageServerLoad } from './$types';

/** One ad between two sections + up to this many in the end-of-article strip. */
const END_ADS = 3;

function toAdData(ad: AdProduct): AffiliateAdData {
	return {
		slug: ad.slug,
		name: ad.name,
		blurb: adBlurb(ad.descriptionMd),
		merchant: ad.merchant,
		url: ad.url,
		cover: ad.cover?.key ? imgSources(ad.cover, { w: 480, h: 300, fit: 'fill' }) : null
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

	// Affiliate ads: products whose tags overlap the article's, best match
	// between the two middle sections, the rest after the article.
	const ranked = await listAdsForTags(
		{ db: getDb() },
		{ tags: article.tags, sitePillarSlugs: site.pillars, limit: 1 + END_ADS }
	);
	const split = ranked.length > 0 ? splitHtmlForAd(html) : null;
	const ads = placeAds(ranked.map(toAdData), split !== null, END_ADS);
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
