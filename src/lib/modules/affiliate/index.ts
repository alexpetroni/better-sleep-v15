// Universal module barrel: safe to import from components and client code.
// Services and everything db-bound live behind `$lib/modules/affiliate/server`.
export { isAffiliateUrl, placeAds, rankAds, splitHtmlForAd, type AdCandidate } from './ads.ts';
export {
	filterNightMapSkus,
	NIGHT_MAP_SKUS,
	NIGHT_SEGMENT_KEYS,
	type NightMapLink,
	type NightMapSku,
	type NightSegmentKey
} from './night-map.ts';
export { AD_BLURB_MAX, adBlurb } from './blurb.ts';
export type { ProductRow, ProductStatus } from './schema.ts';
export { default as AffiliateAd } from './AffiliateAd.svelte';
export type { AffiliateAdData } from './types.ts';
