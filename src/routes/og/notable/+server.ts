import { getNotableObservations } from '#lib/server/ebird.js';
import { parseView, respondWithMap } from '#lib/server/preview.js';
import { groupByNewest } from '#lib/utilities/places.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) =>
	respondWithMap(async () => {
		const view = parseView(url);
		if (!view) return null;
		const { lat, lng } = view;
		return {
			view,
			caption: { title: 'Rare birds nearby', subtitle: 'Reported on eBird in the last 7 days' },
			places: groupByNewest(await getNotableObservations({ lat, lng, back: 7, dist: 50 }))
		};
	});
