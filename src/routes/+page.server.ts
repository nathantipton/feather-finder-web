import { getTrendingBirds } from '#lib/server/trending.js';
import type { PageServerLoad } from './$types';

/** With fewer than this it would hardly be a list. */
const MIN_TRENDING = 3;

export const load: PageServerLoad = async ({ setHeaders }) => {
	const trending = await getTrendingBirds();
	setHeaders({
		'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400'
	});
	return { trending: trending.length >= MIN_TRENDING ? trending : [] };
};
