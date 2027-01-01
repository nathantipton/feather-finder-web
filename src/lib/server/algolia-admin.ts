import { PRIVATE_ALGOLIA_ADMIN_KEY } from '$app/env/private';
import { PUBLIC_ALGOLIA_APP_ID } from '$app/env/public';
import type { SpeciesRecord } from '#lib/models/ebird.js';
import { algoliasearch } from 'algoliasearch';

const indexName = 'species';
const createClient = () => algoliasearch(PUBLIC_ALGOLIA_APP_ID, PRIVATE_ALGOLIA_ADMIN_KEY);

export async function addRegionToSpeciesRecords(region: string, speciesCodes: string[]) {
	await createClient().partialUpdateObjects({
		indexName,
		createIfNotExists: false,
		objects: speciesCodes.map((objectID) => ({
			objectID,
			regions: { _operation: 'AddUnique', value: region }
		}))
	});
}

/**
 * Ranks species that match a search equally well by how many US states have recorded them, and
 * lets birders search by scientific name and by codes such as RTHA for Red-tailed Hawk.
 */
export async function updateSearchRanking(stateLists: string[][]) {
	const client = createClient();
	const states = new Map<string, number>();
	for (const speciesCode of stateLists.flat()) {
		states.set(speciesCode, (states.get(speciesCode) ?? 0) + 1);
	}

	await client.partialUpdateObjects({
		indexName,
		createIfNotExists: false,
		waitForTasks: true,
		objects: [...states].map(([objectID, count]) => ({ objectID, states: count }))
	});

	const codes = ['comNameCodes', 'bandingCodes'];
	await client.setSettings({
		indexName,
		indexSettings: {
			searchableAttributes: ['unordered(comName)', codes.join(','), 'unordered(sciName)'],
			// A code with a typo is another bird, and scientific names resemble too many other words.
			disableTypoToleranceOnAttributes: [...codes, 'sciName'],
			disablePrefixOnAttributes: codes,
			// Puts wrens before the Wrentit.
			exactOnSingleWordQuery: 'word',
			customRanking: ['desc(states)', 'asc(taxonOrder)']
		}
	});
}

export async function flagSpeciesAsHybrid() {
	const client = createClient();
	const objects: { objectID: string; hybrid: boolean }[] = [];

	await client.browseObjects<SpeciesRecord>({
		indexName,
		browseParams: { attributesToRetrieve: ['comName'] },
		aggregator: ({ hits }) => {
			for (const { objectID, comName } of hits) {
				objects.push({ objectID, hybrid: comName?.includes('(hybrid)') ?? false });
			}
		}
	});

	await client.partialUpdateObjects({ indexName, createIfNotExists: false, objects });
}
