import { describe, expect, it } from 'vitest';
import { describeStaticMap } from './static-map.js';

const pin = (lat: number, lng: number, tone: 1 | 4 | 'recent' = 1) => ({ lat, lng, tone });

describe('describeStaticMap', () => {
	it('fits all pins without a view, with the first one on top', () => {
		expect(describeStaticMap([pin(35, -78, 'recent'), pin(40, -90, 4)])).toBe(
			'pin-s+a3b1c6(-90,40),pin-s+dc2626(-78,35)/auto/1200x630'
		);
	});

	it('does not zoom in all the way on a single place', () => {
		expect(describeStaticMap([pin(35, -78)])).toBe('pin-l+ff680a(-78,35)/-78,35,9/1200x630');
	});

	it('only draws what is in view, also across the date line', () => {
		const view = { lat: 0, lng: 179.9, zoom: 8 };
		const map = describeStaticMap([pin(0, -179.9), pin(0.3, 179), pin(0, 170), pin(9, 180)], view);
		expect(map).toBe('pin-s+ff680a(179,0.3),pin-s+ff680a(-179.9,0)/179.9,0,8/1200x630');
	});

	it('can show a part of the map without pins', () => {
		expect(describeStaticMap([], { lat: 1, lng: 2, zoom: 3 })).toBe('2,1,3/1200x630');
	});

	it('keeps the first of the pins that would hide each other', () => {
		const pins = [pin(35, -78, 'recent'), pin(35.001, -78.001, 4), pin(36, -79)];
		expect(describeStaticMap(pins)).not.toContain('a3b1c6');
	});

	it('stays within the longest address that Mapbox accepts', () => {
		const pins = Array.from({ length: 5000 }, (_, i) =>
			pin(-80.123 + (i % 70) * 2.1, -170.123 + Math.floor(i / 70) * 4.7)
		);
		expect(encodeURI(describeStaticMap(pins)).length).toBeLessThan(7500);
	});
});
