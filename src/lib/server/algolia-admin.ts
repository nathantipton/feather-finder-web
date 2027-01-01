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
