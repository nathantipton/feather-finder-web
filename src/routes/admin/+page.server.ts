import { dev } from '$app/env';
import { addRegionToSpeciesRecords, flagSpeciesAsHybrid } from '#lib/server/algolia-admin.js';
import { getSpeciesList } from '#lib/server/ebird.js';
import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** Actions run without `load`, so each one has to check this for itself. */
function assertDev() {
	if (!dev) error(404, 'Not found');
}

export const load: PageServerLoad = () => assertDev();

export const actions: Actions = {
	sync_region: async () => {
		assertDev();
		// TODO: Add a region parameter to the request and create a script to run this for all regions
		const region = 'US-NC';
		await addRegionToSpeciesRecords(region, await getSpeciesList(region));
	},

	flag_hybrid: async () => {
		assertDev();
		await flagSpeciesAsHybrid();
	}
};
