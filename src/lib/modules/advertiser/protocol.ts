import { isHttpUrl } from '../../util/url.ts';
import { normalizeTags } from '../../util/tags.ts';

/**
 * The advertiser API, version 1 — the wire contract between this site (the
 * publisher) and an ad network that answers "which of your products fit a
 * page about these topics?". Pure: parsing and validation only, shared by
 * the simulated server (`/api/advertiser/v1/ads`), the HTTP client and the
 * mock provider.
 *
 *   GET {base}/v1/ads?tags=magneziu,stres&exclude=sarcina&limit=2
 *                    &placement=blog/<slug>&publisher=<domain>
 *
 * - `tags`      the page's topic tags (comma-separated, normalised).
 * - `exclude`   brand-safety tags: a request carrying one gets no offer, and
 *               no product carrying one is ever returned.
 * - `limit`     1 or 2 (clamped; default 2).
 * - `placement` / `publisher` are echoed into the tracking parameters of
 *               every offer link.
 */

export const AD_API_VERSION = 'v1';
export const AD_LIMIT_MAX = 2;
export const AD_PLACEMENT_MAX = 120;

export interface AdRequest {
	tags: string[];
	exclude: string[];
	limit: number;
	placement: string;
	publisher: string;
}

export interface AdOffer {
	/** The advertiser's product id (stable across catalogue refreshes). */
	id: string;
	name: string;
	/** Product page link with the tracking parameters already applied. */
	url: string;
	/** Absolute http(s) packshot on the advertiser's host, or null. */
	imageUrl: string | null;
	/** The advertiser's own short pitch, plain text. */
	blurb: string;
	/** The request tags this offer matched, most specific first. */
	matchedTags: string[];
	/** Relevance (higher = better); only comparable within one response. */
	score: number;
}

export interface AdResponse {
	version: typeof AD_API_VERSION;
	requestId: string;
	advertiser: { id: string; name: string };
	/** 0–`limit` offers, best first. */
	offers: AdOffer[];
}

function list(value: string | null): string[] {
	return value ? normalizeTags(value.split(',')) : [];
}

function clampLimit(raw: string | number | null | undefined): number {
	const n = Number(raw);
	if (!Number.isInteger(n) || n < 1) return AD_LIMIT_MAX;
	return Math.min(n, AD_LIMIT_MAX);
}

/** Normalise a request built in code (tags deduped/slugged, limit clamped). */
export function normalizeAdRequest(
	input: Partial<AdRequest> & { tags: readonly string[] }
): AdRequest {
	return {
		tags: normalizeTags(input.tags),
		exclude: normalizeTags(input.exclude ?? []),
		limit: clampLimit(input.limit),
		placement: (input.placement ?? '').slice(0, AD_PLACEMENT_MAX),
		publisher: (input.publisher ?? '').slice(0, AD_PLACEMENT_MAX)
	};
}

/** The server side: a request from query parameters. Never throws. */
export function parseAdQuery(params: URLSearchParams): AdRequest {
	return normalizeAdRequest({
		tags: list(params.get('tags')),
		exclude: list(params.get('exclude')),
		limit: clampLimit(params.get('limit')),
		placement: params.get('placement') ?? '',
		publisher: params.get('publisher') ?? ''
	});
}

/** The client side: query parameters for a request. */
export function adQueryString(req: AdRequest): string {
	const params = new URLSearchParams();
	params.set('tags', req.tags.join(','));
	if (req.exclude.length) params.set('exclude', req.exclude.join(','));
	params.set('limit', String(req.limit));
	if (req.placement) params.set('placement', req.placement);
	if (req.publisher) params.set('publisher', req.publisher);
	return params.toString();
}

function isRecord(v: unknown): v is Record<string, unknown> {
	return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isStringArray(v: unknown): v is string[] {
	return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

function parseOffer(v: unknown): AdOffer | null {
	if (!isRecord(v)) return null;
	const { id, name, url, imageUrl, blurb, matchedTags, score } = v;
	if (typeof id !== 'string' || !id || typeof name !== 'string' || !name) return null;
	if (typeof url !== 'string' || !isHttpUrl(url)) return null;
	if (typeof score !== 'number' || !Number.isFinite(score)) return null;
	return {
		id,
		name,
		url,
		imageUrl: typeof imageUrl === 'string' && isHttpUrl(imageUrl) ? imageUrl : null,
		blurb: typeof blurb === 'string' ? blurb : '',
		matchedTags: isStringArray(matchedTags) ? matchedTags : [],
		score
	};
}

/**
 * Validate a response body from the network. A third party's JSON is
 * untrusted: a malformed response is null, malformed offers are dropped,
 * and never more than `limit` offers survive.
 */
export function parseAdResponse(body: unknown, limit: number): AdResponse | null {
	if (!isRecord(body) || body.version !== AD_API_VERSION) return null;
	const { requestId, advertiser, offers } = body;
	if (typeof requestId !== 'string' || !isRecord(advertiser) || !Array.isArray(offers)) return null;
	if (typeof advertiser.id !== 'string' || typeof advertiser.name !== 'string') return null;
	return {
		version: AD_API_VERSION,
		requestId,
		advertiser: { id: advertiser.id, name: advertiser.name },
		offers: offers
			.map(parseOffer)
			.filter((o): o is AdOffer => o !== null)
			.slice(0, clampLimit(limit))
	};
}
