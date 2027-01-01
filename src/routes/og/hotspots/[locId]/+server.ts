import { getHotspotInfo } from '#lib/server/ebird.js';
import { getRegionName } from '#lib/utilities/places.js';
import { respondWithMap } from '#lib/server/preview.js';
import type { RequestHandler } from './$types';

/** Close enough to see the roads and water around a hotspot. */
const ZOOM = 13;

export const GET: RequestHandler = ({ params: { locId } }) =>
	respondWithMap(async () => {
		const hotspot = await getHotspotInfo(locId);
		const { name, latitude: lat, longitude: lng } = hotspot;
		return {
			caption: { title: name, subtitle: `Birding hotspot in ${getRegionName(hotspot)}` },
			places: [{ id: locId, name, lat, lng, tone: 1, searchText: '' }],
			view: { lat, lng, zoom: ZOOM }
		};
	});
