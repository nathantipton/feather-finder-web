import { PUBLIC_ALGOLIA_APP_ID, PUBLIC_ALGOLIA_SEARCH_KEY } from '$app/env/public';
import { liteClient } from 'algoliasearch/lite';
import type { SpeciesRecord } from './models/ebird.js';

const client = liteClient(PUBLIC_ALGOLIA_APP_ID, PUBLIC_ALGOLIA_SEARCH_KEY);

/** Searches species seen in the US, leaving out hybrids. */
export async function searchSpecies(query: string, hitsPerPage = 20) {
	const { results } = await client.searchForHits<SpeciesRecord>({
		requests: [
			{
				indexName: 'species',
				query,
				hitsPerPage,
				filters: 'regions:US AND hybrid:false',
				clickAnalytics: true
			}
		]
	});
	const { hits, nbHits = hits.length, queryID } = results[0];
	return { hits, nbHits, queryID };
}
