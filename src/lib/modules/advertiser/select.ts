import { originOfUrl } from '../../util/url.ts';

/**
 * Provider selection and the advertiser's image origin — pure, so they are
 * unit-testable and usable by the CSP builder. Mock is the default;
 * `ADVERTISER_PROVIDER=http` requires `ADVERTISER_API_URL` (absolute
 * http(s)) — a missing URL is a boot error, never a silent fallback.
 */
export interface AdvertiserEnv {
	ADVERTISER_PROVIDER?: string;
	ADVERTISER_API_URL?: string;
	ADVERTISER_API_KEY?: string;
	ADVERTISER_IMAGE_ORIGIN?: string;
}

export type AdvertiserSelection =
	{ kind: 'mock' } | { kind: 'http'; baseUrl: string; apiKey: string };

export function selectAdvertiser(env: AdvertiserEnv): AdvertiserSelection {
	const requested = env.ADVERTISER_PROVIDER?.trim() || 'mock';
	if (requested === 'mock') return { kind: 'mock' };
	if (requested === 'http') {
		const baseUrl = env.ADVERTISER_API_URL?.trim() ?? '';
		if (!originOfUrl(baseUrl)) {
			throw new Error('ADVERTISER_PROVIDER=http requires an absolute http(s) ADVERTISER_API_URL');
		}
		return { kind: 'http', baseUrl, apiKey: env.ADVERTISER_API_KEY?.trim() ?? '' };
	}
	throw new Error(`Unknown ADVERTISER_PROVIDER "${requested}". Expected "mock" or "http".`);
}

/**
 * The one origin ad packshots may load from (it goes into CSP img-src):
 * `ADVERTISER_IMAGE_ORIGIN` when set (`none`, or anything that is not an
 * http(s) URL, switches pictures off — e2e does that so no browser request
 * leaves localhost), else the mock catalogue's own origin while the mock is
 * live, else none — offers then render without a picture.
 */
export function advertiserImageOrigin(env: AdvertiserEnv, mockOrigin: string): string | null {
	const explicit = env.ADVERTISER_IMAGE_ORIGIN?.trim();
	if (explicit) return originOfUrl(explicit);
	const kind = env.ADVERTISER_PROVIDER?.trim() || 'mock';
	return kind === 'mock' ? originOfUrl(mockOrigin) : null;
}
