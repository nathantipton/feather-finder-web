import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RALEIGH, createHotspot } from '../../../tests/support/fixtures.ts';
import * as ebird from './ebird.js';

const area = { ...RALEIGH, back: 7, dist: 25 };
const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>();

function respond(body: unknown, status = 200) {
	fetch.mockImplementation(() => Promise.resolve(Response.json(body, { status })));
}

beforeEach(() => {
	fetch.mockReset();
	vi.stubGlobal('fetch', fetch);
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

it('sends the key as a header, never in the URL', async () => {
	respond([]);
	await ebird.getNotableObservations(area);
	const [url, init] = fetch.mock.calls[0];
	expect(init.headers).toEqual({ 'X-eBirdApiToken': 'test-ebird-key' });
	expect(url.href).not.toContain('test-ebird-key');
});

it.each([
	['notable sightings', () => ebird.getNotableObservations(area), '/data/obs/geo/recent/notable'],
	['all sightings', () => ebird.getRecentObservations(area), '/data/obs/geo/recent'],
	[
		'sightings of a species',
		() => ebird.getNearestObservations('norcar', area),
		'/data/nearest/geo/recent/norcar'
	],
	['hotspots', () => ebird.getNearbyHotspots(area), '/ref/hotspot/geo'],
	['a hotspot', () => ebird.getHotspotInfo('L1'), '/ref/hotspot/info/L1'],
	['birds at a hotspot', () => ebird.getHotspotObservations('L1'), '/data/obs/L1/recent'],
	['checklists', () => ebird.getHotspotChecklists('L1'), '/product/lists/L1'],
	['a species list', () => ebird.getSpeciesList('US-NC'), '/product/spplist/US-NC']
])('asks the right endpoint for %s', async (_, call, path) => {
	respond([]);
	await call();
	expect(fetch.mock.calls[0][0].pathname).toBe(path);
});

describe('hotspots visited lately', () => {
	beforeEach(() => {
		// Noon in New York, which is the clock that eBird counts back from.
		vi.useFakeTimers({ now: new Date('2026-12-31T17:00:00Z') });
		return () => vi.useRealTimers();
	});

	it('are picked out here, as eBird takes very long to do that', async () => {
		const visits = ['2026-12-31 08:00', '2026-12-24 12:00', '2026-12-24 11:59', undefined];
		respond(visits.map((latestObsDt) => createHotspot({ latestObsDt })));
		const found = await ebird.getNearbyHotspots(area);
		expect(found.map(({ latestObsDt }) => latestObsDt)).toEqual(visits.slice(0, 2));
		expect(Object.fromEntries(fetch.mock.calls[0][0].searchParams)).toEqual({
			...{ lat: '35.78', lng: '-78.64', dist: '25', fmt: 'json' }
		});
	});
});

describe('errors', () => {
	it.each([
		[400, 404],
		[404, 404],
		[410, 404],
		[403, 502],
		[429, 502],
		[500, 502]
	])('turns a %i from eBird into a %i', async (upstream, status) => {
		respond({}, upstream);
		await expect(ebird.getHotspotInfo('L1')).rejects.toMatchObject({ status });
	});

	it('reports a failed connection as a 502', async () => {
		fetch.mockRejectedValue(new TypeError('fetch failed'));
		await expect(ebird.getHotspotInfo('L1')).rejects.toMatchObject({ status: 502 });
	});

	it('reports an unknown species, for which eBird returns an empty list', async () => {
		respond([]);
		await expect(ebird.getSpeciesTaxonomy('zzzzzz')).rejects.toMatchObject({ status: 404 });
	});
});

it.each(['../admin', 'L1/../../x', 'l1', '', 'L'])(
	'does not pass the location "%s" on to eBird',
	async (locId) => {
		await expect(async () => ebird.getHotspotInfo(locId)).rejects.toMatchObject({ status: 404 });
		expect(fetch).not.toHaveBeenCalled();
	}
);

it.each(['../x', 'nor car', 'a', 'x'.repeat(13)])(
	'does not pass the species "%s" on to eBird',
	async (code) => {
		await expect(ebird.getSpeciesTaxonomy(code)).rejects.toMatchObject({ status: 404 });
		await expect(async () => ebird.getNearestObservations(code, area)).rejects.toMatchObject({
			status: 404
		});
		expect(fetch).not.toHaveBeenCalled();
	}
);
