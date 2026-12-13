// Universal module barrel: the v1 wire protocol and the matching engine are
// pure and safe anywhere. Providers and the env-bound singleton live behind
// `$lib/modules/advertiser/server`.
export {
	AD_API_VERSION,
	AD_LIMIT_MAX,
	adQueryString,
	normalizeAdRequest,
	parseAdQuery,
	parseAdResponse,
	type AdOffer,
	type AdRequest,
	type AdResponse
} from './protocol.ts';
export {
	matchOffers,
	SECOND_OFFER_MIN_RATIO,
	tagWeights,
	trackedUrl,
	type Catalog,
	type CatalogProduct
} from './match.ts';
