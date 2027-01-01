import {
	getHotspotChecklists,
	getHotspotInfo,
	getHotspotObservations,
	getSpeciesList
} from '#lib/server/ebird.js';
import { HOTSPOT_BACK_DAYS } from '#lib/utilities/places.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params: { locId }, setHeaders }) => {
	const [hotspot, observations, checklists, speciesCodes] = await Promise.all([
		getHotspotInfo(locId),
		getHotspotObservations(locId, HOTSPOT_BACK_DAYS),
		getHotspotChecklists(locId),
		getSpeciesList(locId)
	]);

	setHeaders({
		'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
	});

	return {
		backDays: HOTSPOT_BACK_DAYS,
		totalSpecies: speciesCodes.length,
		observations,
		// Only what the page shows: eBird also sends the names of the observers.
		checklists: checklists.map(({ subId, numSpecies, isoObsDate }) => ({
			subId,
			numSpecies,
			isoObsDate
		})),
		hotspot: {
			locId,
			name: hotspot.name,
			lat: hotspot.latitude,
			lng: hotspot.longitude,
			region: [hotspot.subnational2Name, hotspot.subnational1Name, hotspot.countryName]
				.filter(Boolean)
				.join(', ')
		}
	};
};
