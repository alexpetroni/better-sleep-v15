// Server module barrel: services and the products media reference check
// (wired into deleteMedia via $lib/server/media-library.ts).
export { productsMediaReferenceCheck } from './media-ref.ts';
export { productPillars, products } from './schema.ts';
export {
	activeNightMapLinks,
	createProduct,
	getProduct,
	listAdsForTags,
	listProducts,
	updateProduct,
	type AdProduct,
	type AffiliateDeps,
	type AffiliateError,
	type AffiliateResult,
	type ProductPatch,
	type ProductWithPillars
} from './service.ts';
