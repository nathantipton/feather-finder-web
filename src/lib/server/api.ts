import { parseAreaQuery, type AreaQuery } from '#lib/utilities/area.js';
import { error } from '@sveltejs/kit';

export function requireAreaQuery(url: URL): AreaQuery {
	return parseAreaQuery(url.searchParams) ?? error(400, 'Valid lat and lng values are required');
}

/**
 * New checklists trickle in, so answers are reused for a few minutes. After that the CDN still
 * answers right away with what it has, and fetches a fresh copy in the background.
 */
const CACHE_CONTROL = 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600';

export function cachedJson(data: unknown) {
	return Response.json(data, {
		headers: { 'cache-control': CACHE_CONTROL }
	});
}
