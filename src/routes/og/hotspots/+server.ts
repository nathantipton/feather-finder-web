import { getNearbyHotspots } from '#lib/server/ebird.js';
import { parseView, respondWithMap } from '#lib/server/preview.js';
import { toHotspotPlaces } from '#lib/utilities/places.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) =>
	respondWithMap(async () => {
		const view = parseView(url);
		if (!view) return null;
		const { lat, lng } = view;
		return {
			view,
			caption: { title: 'Birding hotspots', subtitle: 'Visited by birders in the last 30 days' },
			places: toHotspotPlaces(await getNearbyHotspots({ lat, lng, back: 30, dist: 50 }))
		};
	});
