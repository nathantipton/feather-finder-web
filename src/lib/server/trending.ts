import {
	PRIVATE_ALGOLIA_ADMIN_KEY,
	PRIVATE_ALGOLIA_ANALYTICS_KEY,
	PRIVATE_ALGOLIA_ANALYTICS_URL
} from '$app/env/private';
import { PUBLIC_ALGOLIA_APP_ID } from '$app/env/public';
import { findBestMatches } from '#lib/search.js';

export interface TrendingBird {
	speciesCode: string;
	comName: string;
}

/** Algolia keeps a week of statistics on the current plan. */
const DAYS = 7;
const TIMEOUT_MS = 3000;
/** Fewer searches than this say more about one visitor than about a trend. */
const MIN_SEARCHES = 3;

const toDate = (daysAgo: number) =>
	new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);

/**
 * The birds that were searched for most in the last week. Only shows which birds the searches
 * led to, never what people typed. Empty when that can't be determined.
 */
export async function getTrendingBirds(limit = 5): Promise<TrendingBird[]> {
	try {
		const query = new URLSearchParams({
			index: 'species',
			startDate: toDate(DAYS - 1),
			endDate: toDate(0),
			limit: '50'
		});
		const response = await fetch(`${PRIVATE_ALGOLIA_ANALYTICS_URL}/2/searches?${query}`, {
			headers: {
				'X-Algolia-Application-Id': PUBLIC_ALGOLIA_APP_ID,
				'X-Algolia-API-Key': PRIVATE_ALGOLIA_ANALYTICS_KEY || PRIVATE_ALGOLIA_ADMIN_KEY
			},
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
		if (!response.ok) throw new Error(`Algolia responded ${response.status}`);

		const data = (await response.json()) as {
			searches: { search: string; count: number; nbHits: number }[] | null;
		};
		const searches = (data.searches ?? []).filter(({ search, nbHits }) => search && nbHits);
		if (!searches.length) return [];

		// Different searches can be for the same bird, such as "cardinal" and "northern cardinal".
		const matches = await findBestMatches(searches.map(({ search }) => search));
		const totals = new Map<string, TrendingBird & { count: number }>();
		for (const [index, match] of matches.entries()) {
			if (!match) continue;
			const { speciesCode, comName } = match;
			const count = (totals.get(speciesCode)?.count ?? 0) + searches[index].count;
			totals.set(speciesCode, { speciesCode, comName, count });
		}
		return [...totals.values()]
			.filter(({ count }) => count >= MIN_SEARCHES)
			.sort((a, b) => b.count - a.count)
			.slice(0, limit)
			.map(({ speciesCode, comName }) => ({ speciesCode, comName }));
	} catch (cause) {
		// The home page does fine without this.
		console.error('Could not load trending searches', cause);
		return [];
	}
}
