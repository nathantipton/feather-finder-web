import { getSpeciesTaxonomy } from '#lib/server/ebird.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	const species = await getSpeciesTaxonomy(params.speciesCode);
	// The taxonomy is updated once a year. Only the CDN keeps it, and it is cleared on deploy.
	setHeaders({ 'cache-control': 'public, max-age=0, s-maxage=86400' });
	return { species };
};
