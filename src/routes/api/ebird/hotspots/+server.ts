import { cachedJson, requireAreaQuery } from '#lib/server/api.js';
import { getNearbyHotspots } from '#lib/server/ebird.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) =>
	cachedJson(await getNearbyHotspots(requireAreaQuery(url)));
