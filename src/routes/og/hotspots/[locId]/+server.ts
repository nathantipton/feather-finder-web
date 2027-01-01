import { getHotspotInfo } from '#lib/server/ebird.js';
import { respondWithMap } from '#lib/server/preview.js';
import type { RequestHandler } from './$types';

/** Close enough to see the roads and water around a hotspot. */
const ZOOM = 13;

export const GET: RequestHandler = ({ params: { locId } }) =>
	respondWithMap(async () => {
		const { name, latitude: lat, longitude: lng } = await getHotspotInfo(locId);
		return {
			places: [{ id: locId, name, lat, lng, tone: 1, searchText: '' }],
			view: { lat, lng, zoom: ZOOM }
		};
	});
