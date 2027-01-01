import { describe, expect, it } from 'vitest';
import {
	distanceKm,
	findGap,
	getBounds,
	getSearchRadius,
	isInBounds,
	type LoadedArea
} from './coverage.js';

const raleigh = { lat: 35.78, lng: -78.64 };

it('measures distances', () => {
	expect(distanceKm(raleigh, raleigh)).toBe(0);
	// Raleigh to Washington, D.C.
	expect(distanceKm(raleigh, { lat: 38.9, lng: -77.04 })).toBeCloseTo(375, -1);
});

describe('getBounds', () => {
	it('shows the whole world at zoom 0', () => {
		const bounds = getBounds({ lat: 0, lng: 0 }, 0, 512, 512);
		expect(bounds).toMatchObject({ north: 85, south: -85, halfWidth: 180 });
	});

	it('halves the view with every zoom level', () => {
		const width = (zoom: number) => getBounds(raleigh, zoom, 900, 700).halfWidth;
		expect(width(9)).toBeCloseTo(width(8) / 2);
	});

	it('works across the date line', () => {
		const bounds = getBounds({ lat: 0, lng: 179 }, 6, 900, 700);
		expect(isInBounds(bounds, { lat: 0, lng: -179 })).toBe(true);
		expect(isInBounds(bounds, { lat: 0, lng: 100 })).toBe(false);
	});
});

describe('findGap', () => {
	/** Searches until the view is covered, and returns what was loaded. */
	function loadAll(zoom: number, loaded: LoadedArea[] = [], center = raleigh) {
		const bounds = getBounds(center, zoom, 900, 700);
		const radius = getSearchRadius(bounds);
		const added: LoadedArea[] = [];
		for (let i = 0; i < 100; i++) {
			const gap = findGap(bounds, [...loaded, ...added], radius);
			if (!gap) return added;
			added.push({ center: gap, radius });
		}
		throw new Error('The view never got covered');
	}

	it('needs a single search when zoomed in', () => {
		expect(loadAll(11)).toEqual([{ center: { lat: 35.8, lng: -78.6 }, radius: 25 }]);
	});

	it('pages through a larger view, starting in the middle', () => {
		const areas = loadAll(8);
		expect(areas.length).toBeGreaterThan(3);
		expect(distanceKm(areas[0].center, raleigh)).toBeLessThan(15);
	});

	it('makes the same search for views that are close together', () => {
		expect(loadAll(11, [], { lat: 35.77, lng: -78.63 })).toEqual(loadAll(11));
	});

	it('only loads what is new after a move', () => {
		const loaded = loadAll(11);
		expect(loadAll(12, loaded)).toEqual([]);
		expect(loadAll(11, loaded, { lat: 35.78, lng: -78.3 })).toHaveLength(1);
	});
});
