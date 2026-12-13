// Server module barrel: the env-bound advertiser singleton, the mock
// catalogue (for the admin simulator) and the providers. Mock is the
// default everywhere; the HTTP client is live only with
// ADVERTISER_PROVIDER=http and an ADVERTISER_API_URL.
import { env } from '$env/dynamic/private';
import { positiveIntEnv } from '$lib/server/env';
import { ADVERTISER_TIMEOUT_MS_DEFAULT, createHttpAdvertiser } from './http-provider.ts';
import { createMockAdvertiser } from './mock-provider.ts';
import type { AdvertiserProvider } from './provider.ts';
import { advertiserImageOrigin, selectAdvertiser, type AdvertiserEnv } from './select.ts';
import { mockCatalog } from './mock-provider.ts';

export { createHttpAdvertiser, type HttpAdvertiserOptions } from './http-provider.ts';
export { createMockAdvertiser, mockCatalog } from './mock-provider.ts';
export { emptyResponse, type AdvertiserProvider } from './provider.ts';
export { advertiserImageOrigin, selectAdvertiser, type AdvertiserEnv } from './select.ts';

/** The advertiser's variables out of the process env (typed, nothing else). */
function advertiserEnv(): AdvertiserEnv {
	return {
		ADVERTISER_PROVIDER: env.ADVERTISER_PROVIDER,
		ADVERTISER_API_URL: env.ADVERTISER_API_URL,
		ADVERTISER_API_KEY: env.ADVERTISER_API_KEY,
		ADVERTISER_IMAGE_ORIGIN: env.ADVERTISER_IMAGE_ORIGIN
	};
}

/** The one origin offer pictures may render from (the same one CSP allows). */
export function getAdvertiserImageOrigin(): string | null {
	return advertiserImageOrigin(advertiserEnv(), mockCatalog.advertiser.origin);
}

let instance: AdvertiserProvider | undefined;
let simulator: AdvertiserProvider | undefined;

/** The site's advertiser, selected once per process from env (fails fast). */
export function getAdvertiser(): AdvertiserProvider {
	if (!instance) {
		const selection = selectAdvertiser(advertiserEnv());
		instance =
			selection.kind === 'http'
				? createHttpAdvertiser({
						baseUrl: selection.baseUrl,
						apiKey: selection.apiKey,
						timeoutMs: positiveIntEnv(env.ADVERTISER_TIMEOUT_MS, ADVERTISER_TIMEOUT_MS_DEFAULT)
					})
				: createMockAdvertiser();
		console.log(`advertiser provider: ${instance.kind}`);
	}
	return instance;
}

/** The simulated advertiser behind `/api/advertiser/v1/ads` — always the mock. */
export function getAdvertiserSimulator(): AdvertiserProvider {
	simulator ??= createMockAdvertiser();
	return simulator;
}
