import type { AdRequest, AdResponse } from './protocol.ts';

/**
 * The site talks to an advertiser through this interface. Dev and every
 * test use the mock (an in-process simulator over the vendored catalogue);
 * `ADVERTISER_PROVIDER=http` calls a real network over the v1 protocol
 * (`protocol.ts`) — including this site's own simulated endpoint.
 *
 * `match` never throws: ads are optional page furniture, so a slow, broken
 * or misconfigured advertiser yields no offers, never a failed article.
 */
export interface AdvertiserProvider {
	readonly kind: 'mock' | 'http';
	match(req: AdRequest): Promise<AdResponse>;
}

export function emptyResponse(advertiser = { id: '', name: '' }): AdResponse {
	return { version: 'v1', requestId: '', advertiser, offers: [] };
}
