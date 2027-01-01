import { describe, expect, it } from 'vitest';
import { parseAreaQuery, wrapLongitude } from './area.js';

const parse = (query: string) => parseAreaQuery(new URLSearchParams(query));

describe('parseAreaQuery', () => {
	it('applies defaults', () => {
		expect(parse('lat=35.5&lng=-78')).toEqual({ lat: 35.5, lng: -78, back: 7, dist: 25 });
	});

	it('keeps values within what eBird accepts', () => {
		expect(parse('lat=0&lng=0&back=99&dist=-4')).toMatchObject({ back: 30, dist: 1 });
		expect(parse('lat=0&lng=0&back=abc')).toMatchObject({ back: 7 });
	});

	it.each(['', 'lat=35', 'lat=&lng=', 'lat=abc&lng=1', 'lat=91&lng=0', 'lat=0&lng=181'])(
		'rejects "%s"',
		(query) => expect(parse(query)).toBeNull()
	);
});

it('wraps longitudes onto the globe', () => {
	expect(wrapLongitude(190)).toBe(-170);
	expect(wrapLongitude(-190)).toBe(170);
	expect(wrapLongitude(-78)).toBe(-78);
});
