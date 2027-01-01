import {
	getNearestObservations,
	getObservationsInUS,
	getSpeciesTaxonomy
} from '#lib/server/ebird.js';
import { parseView, respondWithMap } from '#lib/server/preview.js';
import type { Coordinates } from '#lib/utilities/area.js';
import { groupByNewest } from '#lib/utilities/places.js';
import type { RequestHandler } from './$types';

const LAST_MONTH = { back: 30, dist: 50 };
const MIDDLE_OF_US = { lat: 39.83, lng: -98.58 };

/** Where a bird was seen lately: on the map that was shared, or else anywhere. */
export const GET: RequestHandler = ({ url, params: { speciesCode } }) =>
	respondWithMap(async () => {
		const view = parseView(url);
		// Also refuses what is not a bird, before asking for its sightings.
		const { comName } = await getSpeciesTaxonomy(speciesCode);
		const caption = { title: comName, subtitle: 'Sightings of the last 30 days' };
		const load = ({ lat, lng }: Coordinates) =>
			getNearestObservations(speciesCode, { lat, lng, ...LAST_MONTH });
		if (view) return { view, caption, places: groupByNewest(await load(view)) };
		const observations = await getObservationsInUS(speciesCode);
		return {
			caption,
			places: groupByNewest(observations.length ? observations : await load(MIDDLE_OF_US))
		};
	});
