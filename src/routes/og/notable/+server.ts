import { getNotableObservations } from '#lib/server/ebird.js';
import { parseView, respondWithMap } from '#lib/server/preview.js';
import { groupByNewest } from '#lib/utilities/places.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) =>
	respondWithMap(async () => {
		const view = parseView(url);
		if (!view) return { places: [] };
		const { lat, lng } = view;
		return {
			view,
			places: groupByNewest(await getNotableObservations({ lat, lng, back: 7, dist: 50 }))
		};
	});
