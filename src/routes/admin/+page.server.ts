import { dev } from '$app/env';
import {
	addRegionToSpeciesRecords,
	flagSpeciesAsHybrid,
	updateSearchRanking
} from '#lib/server/algolia-admin.js';
import { getSpeciesList, getStates } from '#lib/server/ebird.js';
import { error } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** eBird refuses requests that come too quickly, and the live site uses the same key. */
const EBIRD_PAUSE_MS = 500;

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

	/** Takes about a minute. Nothing is changed unless every state could be loaded. */
	update_ranking: async () => {
		assertDev();
		const stateLists: string[][] = [];
		for (const { code } of await getStates()) {
			stateLists.push(await getSpeciesList(code));
			await new Promise((resolve) => setTimeout(resolve, EBIRD_PAUSE_MS));
		}
		await updateSearchRanking(stateLists);
	},

	flag_hybrid: async () => {
		assertDev();
		await flagSpeciesAsHybrid();
	}
};
