import { PUBLIC_MAPBOX_ACCESS_TOKEN } from '$app/env/public';
import { FALLBACK_IMAGE, SITE_URL } from '#lib/site.js';
import { parseCoordinates } from '#lib/utilities/area.js';
import type { Place } from '#lib/utilities/places.js';
import { describeStaticMap, type StaticView } from '#lib/utilities/static-map.js';
import { isHttpError } from '@sveltejs/kit';

const STYLE = 'https://api.mapbox.com/styles/v1/mapbox/navigation-night-v1/static';
const DEFAULT_ZOOM = 9;
const [MIN_ZOOM, MAX_ZOOM] = [3, 14];

/** The part of the map that a shared link opens, if it has one. */
export function parseView({ searchParams }: URL): StaticView | undefined {
	const coordinates = parseCoordinates(searchParams);
	if (!coordinates) return;
	// Rounded, so that links to about the same place share a picture.
	const zoom = Math.round(Number(searchParams.get('zoom')) || DEFAULT_ZOOM);
	return {
		lat: +coordinates.lat.toFixed(2),
		lng: +coordinates.lng.toFixed(2),
		zoom: Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM)
	};
}

/** A picture of a map for a link preview, or the general one when that doesn't work out. */
export async function respondWithMap(
	load: () => Promise<{ places: Place[]; view?: StaticView }>
): Promise<Response> {
	try {
		const { places, view } = await load();
		if (!places.length && !view) return fallback(3600);
		const address = `${STYLE}/${describeStaticMap(places, view)}?access_token=${PUBLIC_MAPBOX_ACCESS_TOKEN}${view ? '' : '&padding=60'}`;
		const response = await fetch(address, {
			// Keeps working when the token is limited to the address of this site.
			headers: { referer: `${SITE_URL}/` },
			signal: AbortSignal.timeout(10_000)
		});
		// Not the address, as it has the token.
		if (!response.ok) throw new Error(`Mapbox responded ${response.status}`);
		return new Response(response.body, {
			headers: {
				'content-type': response.headers.get('content-type') ?? 'image/png',
				'cache-control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'
			}
		});
	} catch (cause) {
		if (isHttpError(cause, 404)) throw cause;
		console.error('Could not make a preview image', cause);
		return fallback(60);
	}
}

function fallback(maxAge: number) {
	return new Response(null, {
		status: 302,
		headers: { location: FALLBACK_IMAGE, 'cache-control': `public, max-age=${maxAge}` }
	});
}
