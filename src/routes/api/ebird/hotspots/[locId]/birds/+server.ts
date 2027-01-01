import { cachedJson } from '#lib/server/api.js';
import { getHotspotObservations } from '#lib/server/ebird.js';
import { HOTSPOT_BACK_DAYS } from '#lib/utilities/places.js';
import type { RequestHandler } from './$types';

/** Which birds were at a hotspot lately, with just enough to compare them to a life list. */
export const GET: RequestHandler = async ({ params }) => {
	const observations = await getHotspotObservations(params.locId, HOTSPOT_BACK_DAYS);
	return cachedJson(observations.map(({ speciesCode, sciName }) => ({ speciesCode, sciName })));
};
