export interface Coordinates {
	lat: number;
	lng: number;
}

export interface AreaQuery extends Coordinates {
	/** How many days to look back, 1 to 30. */
	back: number;
	/** Search radius in kilometres, 1 to 50. */
	dist: number;
}

/** Limits set by the eBird API. */
const MAX_BACK = 30;
const MAX_DIST = 50;

/** The most sightings of one species that eBird returns at once. */
export const NEAREST_LIMIT = 3000;

export const DEFAULT_BACK = 7;
export const DEFAULT_DIST = 25;

function parseNumber(value: string | null): number | null {
	if (value === null || value.trim() === '') return null;
	const number = Number(value);
	return Number.isFinite(number) ? number : null;
}

function parseWithin(value: string | null, max: number, fallback: number) {
	const number = parseNumber(value);
	return number === null ? fallback : Math.min(Math.max(Math.round(number), 1), max);
}

/** Reads `lat` and `lng`, returning null when either is missing or not on the globe. */
export function parseCoordinates(params: Pick<URLSearchParams, 'get'>): Coordinates | null {
	const lat = parseNumber(params.get('lat'));
	const lng = parseNumber(params.get('lng'));
	if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
	return { lat, lng };
}

export function parseAreaQuery(params: Pick<URLSearchParams, 'get'>): AreaQuery | null {
	const coordinates = parseCoordinates(params);
	if (!coordinates) return null;
	return {
		...coordinates,
		back: parseWithin(params.get('back'), MAX_BACK, DEFAULT_BACK),
		dist: parseWithin(params.get('dist'), MAX_DIST, DEFAULT_DIST)
	};
}

/** Maps that wrap around the globe report longitudes beyond 180. */
export function wrapLongitude(lng: number) {
	return ((((lng + 180) % 360) + 360) % 360) - 180;
}
