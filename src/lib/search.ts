import { dev } from '$app/env';
import { PUBLIC_ALGOLIA_APP_ID, PUBLIC_ALGOLIA_SEARCH_KEY } from '$app/env/public';
import { liteClient } from 'algoliasearch/lite';
import type { SpeciesRecord } from './models/ebird.js';

const INDEX = 'species';
const FILTERS = 'regions:US AND hybrid:false';

const client = liteClient(PUBLIC_ALGOLIA_APP_ID, PUBLIC_ALGOLIA_SEARCH_KEY);

/** Searches species seen in the US, leaving out hybrids. */
export async function searchSpecies(query: string, hitsPerPage = 20) {
	const { results } = await client.searchForHits<SpeciesRecord>({
		requests: [
			{
				indexName: INDEX,
				query,
				hitsPerPage,
				filters: FILTERS,
				clickAnalytics: true,
				// Searches made while working on the app would distort the trends.
				analytics: !dev
			}
		]
	});
	const { hits, nbHits = hits.length, queryID } = results[0];
	return { hits, nbHits, queryID };
}

/** The first result for each query, without counting these as searches by a visitor. */
export async function findBestMatches(queries: string[]): Promise<(SpeciesRecord | undefined)[]> {
	const { results } = await client.searchForHits<SpeciesRecord>({
		requests: queries.map((query) => ({
			indexName: INDEX,
			query,
			hitsPerPage: 1,
			filters: FILTERS,
			analytics: false
		}))
	});
	return results.map(({ hits }) => hits[0]);
}
