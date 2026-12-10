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
	cover: ImageSources | null;
}
