import { searchSpecies } from '#lib/search.js';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const query = url.searchParams.get('search')?.trim();
	if (!query) error(400, 'Type the name of a bird to search for.');
	return { query, results: await searchSpecies(query, 60) };
};
