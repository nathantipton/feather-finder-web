import { cachedJson, requireAreaQuery } from '#lib/server/api.js';
import { getNearestObservations } from '#lib/server/ebird.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, params }) =>
	cachedJson(await getNearestObservations(params.speciesCode, requireAreaQuery(url)));
