import { cachedJson, requireAreaQuery } from '#lib/server/api.js';
import { getNotableObservations, getRecentObservations } from '#lib/server/ebird.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const query = requireAreaQuery(url);
	const all = url.searchParams.get('scope') === 'all';
	return cachedJson(await (all ? getRecentObservations(query) : getNotableObservations(query)));
};
