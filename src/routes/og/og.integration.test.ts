import sharp from 'sharp';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createHotspot, createObservation } from '../../../tests/support/fixtures.ts';
import { GET as getHotspots } from './hotspots/+server.js';
import { GET as getHotspot } from './hotspots/[locId]/+server.js';
import { GET as getNotable } from './notable/+server.js';
import { GET as getSpecies } from './species/[speciesCode]/+server.js';

/** What Mapbox draws: a plain gray map. */
let picture: Uint8Array<ArrayBuffer>;
beforeAll(async () => {
	const create = { width: 1200, height: 630, channels: 3, background: '#424b5b' } as const;
	picture = new Uint8Array(await sharp({ create }).png().toBuffer());
});

const MAPBOX = 'api.mapbox.com';
const IN_US = '/data/obs/US/recent/norcar';
const NEAREST = '/data/nearest/geo/recent/norcar';

/** Answers of eBird by path, with a 404 for everything else. */
let upstream: Record<string, unknown>;
let mapbox: () => Response;
let requested: URL[];

beforeEach(() => {
	upstream = { '/ref/taxonomy/ebird': [{ comName: 'Northern Cardinal' }] };
	mapbox = () => new Response(picture);
	requested = [];
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.stubGlobal('fetch', (input: URL | string) => {
		const url = new URL(input);
		requested.push(url);
		if (url.hostname === MAPBOX) return Promise.resolve(mapbox());
		const found = url.pathname in upstream;
		return Promise.resolve(
			Response.json(found ? upstream[url.pathname] : {}, { status: found ? 200 : 404 })
		);
	});
});

const createEvent = (query = '', params: Record<string, string> = {}) =>
	({ url: new URL(`http://localhost/${query}`), params }) as never;
const getMap = () => requested.find(({ hostname }) => hostname === MAPBOX)?.pathname;
const norcar = { speciesCode: 'norcar' };

it('draws where a bird was seen, and lets the CDN keep the picture', async () => {
	upstream[IN_US] = [createObservation(), createObservation({ locId: 'L2', lat: 41, lng: -90 })];
	const response = await getSpecies(createEvent('', norcar));
	expect(response.headers.get('content-type')).toBe('image/jpeg');
	expect(await sharp(await response.arrayBuffer()).metadata()).toMatchObject({
		...{ format: 'jpeg', width: 1200, height: 630 }
	});
	expect(response.headers.get('cache-control')).toContain('s-maxage=86400');
	expect(getMap()).toMatch(/\(-90,41\),pin-s.*\(-78.71,35.76\)\/auto\/1200x630$/);
});

it('looks further away for birds that are not in the US', async () => {
	upstream[IN_US] = [];
	upstream[NEAREST] = [createObservation({ lat: 52, lng: 5 })];
	await getSpecies(createEvent('', norcar));
	expect(getMap()).toContain('(5,52)');
});

it('shows the part of the map that was shared', async () => {
	upstream[NEAREST] = [createObservation()];
	await getSpecies(createEvent('?lat=35.7812&lng=-78.72&zoom=10.4', norcar));
	expect(getMap()).toMatch(/\/-78.72,35.78,10\/1200x630$/);

	requested = [];
	upstream['/data/obs/geo/recent/notable'] = [createObservation()];
	await getNotable(createEvent('?lat=35.78&lng=-78.72&zoom=99'));
	expect(getMap()).toMatch(/\/-78.72,35.78,14\//);

	requested = [];
	upstream['/ref/hotspot/geo'] = [createHotspot()];
	await getHotspots(createEvent('?lat=35.78&lng=-78.72'));
	expect(getMap()).toMatch(/\(-78.71,35.76\)\/-78.72,35.78,9\//);
});

it('shows where a hotspot is', async () => {
	upstream['/ref/hotspot/info/L2'] = { name: 'Lake', latitude: 35.84, longitude: -78.79 };
	await getHotspot(createEvent('', { locId: 'L2' }));
	expect(getMap()).toMatch(/pin-l.*\(-78.79,35.84\)\/-78.79,35.84,13\//);
});

it.each([
	['Mapbox fails', () => (mapbox = () => new Response('', { status: 429 }))],
	['a bird was not seen at all', () => (upstream[IN_US] = upstream[NEAREST] = [])]
])('falls back to the general picture when %s', async (_, arrange) => {
	upstream[IN_US] = [createObservation()];
	arrange();
	const response = await getSpecies(createEvent('', norcar));
	expect(response.status).toBe(302);
	expect(response.headers.get('location')).toBe('/og_image_banner.jpg');
});

it('has nothing for birds that do not exist, and needs a location for a list', async () => {
	await expect(getSpecies(createEvent('', { speciesCode: '../x' }))).rejects.toMatchObject({
		status: 404
	});
	expect((await getNotable(createEvent())).status).toBe(302);
	expect((await getHotspots(createEvent())).status).toBe(302);
	expect(requested).toEqual([]);
});
