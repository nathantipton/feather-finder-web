import { parseAreaQuery, type AreaQuery } from '#lib/utilities/area.js';
import { error } from '@sveltejs/kit';

export function requireAreaQuery(url: URL): AreaQuery {
	return parseAreaQuery(url.searchParams) ?? error(400, 'Valid lat and lng values are required');
}

/**
 * New checklists trickle in, so answers are reused for a few minutes. After that the CDN still
 * answers right away with what it has, and fetches a fresh copy in the background.
 */
const MAX_AGE = 300;

export function cachedJson(data: unknown, maxAge = MAX_AGE) {
	return Response.json(data, {
		headers: {
			'cache-control': `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=3600`
		}
	});
}
