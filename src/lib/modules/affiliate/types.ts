import type { ImageSources } from '../media/index.ts';

/** One affiliate ad as the article page renders it (no row internals). */
export interface AffiliateAdData {
	slug: string;
	name: string;
	/** Plain text, already shortened server-side. */
	blurb: string;
	/** Merchant display name; '' = not shown. */
	merchant: string;
	/** Absolute http(s) affiliate link (validated server-side). */
	url: string;
	/** A picture from our media library (DB products)… */
	cover: ImageSources | null;
	/** …or the advertiser's own packshot URL (allowed by CSP img-src); null = none. */
	imageUrl: string | null;
}
