import { wrapLongitude, type Coordinates } from './area.js';
import type { MarkerTone, Place } from './places.js';

type Pin = Pick<Place, 'lat' | 'lng' | 'tone'>;

export interface StaticView extends Coordinates {
	zoom: number;
}

/** What sites ask for when they show a large picture with a link. */
export const PREVIEW_SIZE = { width: 1200, height: 630 };

/** The `--marker-*` colors of the dark theme, as the pictures use the dark map. */
export const PIN_COLORS: Record<MarkerTone, string> = {
	recent: '#dc2626',
	1: '#ff680a',
	2: '#ffb27a',
	3: '#ffe4d1',
	4: '#a3b1c6'
};

/** Mapbox refuses addresses of more than 8192 characters, and a pin takes about 30. */
const MAX_PINS = 150;
/** Pins that are closer together than this would hide each other. */
const PIN_SPACING = 20;
const TILE_SIZE = 512;
/** Close enough to recognize the area around a single pin. */
const SINGLE_ZOOM = 9;

/** Keeps the first pin of every cell of a grid, `cell` degrees wide. */
function thinOut(pins: Pin[], cell: number) {
	const taken = new Set<string>();
	return pins.filter(({ lat, lng }) => {
		const key = `${Math.round(lng / cell)},${Math.round((lat * 1.25) / cell)}`;
		return !taken.has(key) && taken.add(key);
	});
}

const getSpan = (values: number[]) => Math.max(...values) - Math.min(...values);

/**
 * The part of a Mapbox address that says what is on the picture. The first pins matter most.
 * Without a view, all pins have to fit.
 */
export function describeStaticMap(pins: Pin[], view?: StaticView): string {
	const { width, height } = PREVIEW_SIZE;
	let area = view;
	let listed = pins;
	if (
		!area &&
		pins.length &&
		getSpan(pins.map((p) => p.lng)) + getSpan(pins.map((p) => p.lat)) < 0.1
	)
		area = { lat: pins[0].lat, lng: pins[0].lng, zoom: SINGLE_ZOOM };

	let degrees: number;
	if (area) {
		const { lat, lng, zoom } = area;
		degrees = (width * 360) / (TILE_SIZE * 2 ** zoom);
		// Latitudes take up more room further from the equator, so this keeps a few pins too many.
		const inView = (pin: Pin) =>
			Math.abs(wrapLongitude(pin.lng - lng)) < degrees / 2 &&
			Math.abs(pin.lat - lat) < (degrees * height) / width / 2;
		listed = pins.filter(inView);
	} else {
		const tall = getSpan(pins.map((p) => p.lat)) * (width / height);
		degrees = Math.max(getSpan(pins.map((p) => p.lng)), tall);
	}

	const shape = listed.length === 1 ? 'pin-l' : 'pin-s';
	const overlay = thinOut(listed, (degrees * PIN_SPACING) / width)
		.slice(0, MAX_PINS)
		// What is drawn last ends up on top.
		.reverse()
		.map(
			({ lat, lng, tone }) =>
				`${shape}+${PIN_COLORS[tone].slice(1)}(${+lng.toFixed(3)},${+lat.toFixed(3)})`
		)
		.join(',');
	const position = area ? `${area.lng},${area.lat},${area.zoom}` : 'auto';
	return `${overlay ? `${overlay}/` : ''}${position}/${width}x${height}`;
}
