import { AD_API_VERSION, adQueryString, parseAdResponse, type AdRequest } from './protocol.ts';
import { emptyResponse, type AdvertiserProvider } from './provider.ts';

export const ADVERTISER_TIMEOUT_MS_DEFAULT = 1500;

export interface HttpAdvertiserOptions {
	/** Base URL; the client appends `/v1/ads?…`. */
	baseUrl: string;
	/** Bearer token, server-side only; '' = none. */
	apiKey?: string;
	timeoutMs?: number;
	fetch?: typeof fetch;
	log?: (message: string) => void;
}

/**
 * The real network client. A timeout, a non-2xx, or a body that fails
 * `parseAdResponse` is logged once and answered with no offers — the
 * article still renders, just without ads.
 */
export function createHttpAdvertiser(opts: HttpAdvertiserOptions): AdvertiserProvider {
	const base = opts.baseUrl.replace(/\/+$/, '');
	const doFetch = opts.fetch ?? fetch;
	const log = opts.log ?? ((message: string) => console.warn(message));
	const timeoutMs = opts.timeoutMs ?? ADVERTISER_TIMEOUT_MS_DEFAULT;
	return {
		kind: 'http',
		async match(req: AdRequest) {
			if (req.tags.length === 0) return emptyResponse();
			const url = `${base}/${AD_API_VERSION}/ads?${adQueryString(req)}`;
			try {
				const res = await doFetch(url, {
					headers: {
						accept: 'application/json',
						...(opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {})
					},
					signal: AbortSignal.timeout(timeoutMs)
				});
				if (!res.ok) {
					log(`advertiser: HTTP ${res.status} for placement "${req.placement}"`);
					return emptyResponse();
				}
				const parsed = parseAdResponse(await res.json(), req.limit);
				if (!parsed) {
					log(`advertiser: malformed response for placement "${req.placement}"`);
					return emptyResponse();
				}
				return parsed;
			} catch (err) {
				log(`advertiser: request failed for placement "${req.placement}": ${String(err)}`);
				return emptyResponse();
			}
		}
	};
}
