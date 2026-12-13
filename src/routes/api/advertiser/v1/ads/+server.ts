import { json } from '@sveltejs/kit';
import { parseAdQuery } from '$lib/modules/advertiser';
import { getAdvertiserSimulator } from '$lib/modules/advertiser/server';
import type { RequestHandler } from './$types';

/**
 * The SIMULATED advertiser (protocol v1, `$lib/modules/advertiser`): what a
 * real ad network would answer, served from the vendored catalogue so the
 * HTTP client (`ADVERTISER_PROVIDER=http`, `ADVERTISER_API_URL=<site>/api/
 * advertiser`) and the admin simulator can be exercised end to end. Read-only
 * public catalogue data, no PII; bad parameters are normalised, never 500.
 *
 *   GET /api/advertiser/v1/ads?tags=magneziu,stres&limit=2
 */
export const GET: RequestHandler = async ({ url }) => {
	const response = await getAdvertiserSimulator().match(parseAdQuery(url.searchParams));
	return json(response, { headers: { 'cache-control': 'no-store' } });
};
