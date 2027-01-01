import { wrapLongitude, type Coordinates } from './area.js';

/** The part of the world that the map shows. */
export interface MapBounds {
	center: Coordinates;
	north: number;
	south: number;
	/** Degrees of longitude from the center to either side. */
	halfWidth: number;
}

/** A circle that has been loaded completely. */
export interface LoadedArea {
	center: Coordinates;
	/** In kilometres. */
	radius: number;
}

/**
 * Search radii in kilometres, each with the grid in degrees that its searches snap to.
 * Nearby views then make the exact same requests, which lets everyone share cached answers.
 */
const GRIDS = new Map([
	[5, 0.02],
	[10, 0.05],
	[25, 0.1],
	[50, 0.2]
]);
const DEFAULT_GRID = 0.1;
/** Extra reach to make up for searches that the grid moved away from the middle of the view. */
const SNAP_MARGIN = 1.4;
const MAX_LATITUDE = 85;
const SAMPLES = 8;
const TILE_SIZE = 512;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceKm(a: Coordinates, b: Coordinates) {
	const h =
		Math.sin(toRadians(b.lat - a.lat) / 2) ** 2 +
		Math.cos(toRadians(a.lat)) *
			Math.cos(toRadians(b.lat)) *
			Math.sin(toRadians(b.lng - a.lng) / 2) ** 2;
	return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** What a Web Mercator map of this size in pixels shows. */
export function getBounds(
	center: Coordinates,
	zoom: number,
	width: number,
	height: number
): MapBounds {
	const world = TILE_SIZE * 2 ** zoom;
	const y = Math.log(Math.tan(Math.PI / 4 + toRadians(center.lat) / 2));
	const offset = (height / 2 / world) * 2 * Math.PI;
	const toLatitude = (value: number) => {
		const lat = (Math.atan(Math.sinh(value)) * 180) / Math.PI;
		return Math.min(Math.max(lat, -MAX_LATITUDE), MAX_LATITUDE);
	};
	return {
		center,
		north: toLatitude(y + offset),
		south: toLatitude(y - offset),
		halfWidth: Math.min((width / 2 / world) * 360, 180)
	};
}

export function isInBounds({ center, north, south, halfWidth }: MapBounds, point: Coordinates) {
	return (
		point.lat <= north &&
		point.lat >= south &&
		Math.abs(wrapLongitude(point.lng - center.lng)) <= halfWidth
	);
}

function snapToGrid({ lat, lng }: Coordinates, radius?: number): Coordinates {
	const grid = GRIDS.get(radius ?? 0) ?? DEFAULT_GRID;
	const snap = (value: number) => Number((Math.round(value / grid) * grid).toFixed(2));
	return { lat: snap(lat), lng: snap(wrapLongitude(lng)) };
}

/** How far a search from the middle has to go to include the corners of the view. */
function getReach(bounds: MapBounds) {
	const lng = bounds.center.lng + bounds.halfWidth;
	return (
		SNAP_MARGIN *
		Math.max(
			distanceKm(bounds.center, { lat: bounds.north, lng }),
			distanceKm(bounds.center, { lat: bounds.south, lng })
		)
	);
}

/** The smallest radius that covers the view in one go, or the largest one allowed. */
export function getSearchRadius(bounds: MapBounds) {
	const reach = getReach(bounds);
	const steps = [...GRIDS.keys()];
	return steps.find((step) => step >= reach) ?? steps[steps.length - 1];
}

/**
 * Where to search next to fill in the view, or null when all of it has been loaded.
 * `radius` is how far the next search reaches, if that is known beforehand.
 */
export function findGap(
	bounds: MapBounds,
	loaded: LoadedArea[],
	radius?: number
): Coordinates | null {
	const { center, north, south, halfWidth } = bounds;
	let gap: Coordinates | null = null;
	let gapDistance = Infinity;

	for (let row = 0; row <= SAMPLES; row++) {
		for (let column = 0; column <= SAMPLES; column++) {
			const point = {
				lat: south + ((north - south) * row) / SAMPLES,
				lng: wrapLongitude(center.lng + halfWidth * ((2 * column) / SAMPLES - 1))
			};
			if (loaded.some((area) => distanceKm(area.center, point) <= area.radius)) continue;
			const distance = distanceKm(center, point);
			if (distance < gapDistance) [gap, gapDistance] = [point, distance];
		}
	}

	// One search from the middle beats several that only fill in the edges.
	if (gap && radius && radius >= getReach(bounds)) gap = center;
	return gap && snapToGrid(gap, radius);
}
