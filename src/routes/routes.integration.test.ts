import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createObservation, createSightings } from '../../tests/support/fixtures.ts';
import { GET as getHotspots } from './api/ebird/hotspots/+server.js';
import { GET as getHotspotBirds } from './api/ebird/hotspots/[locId]/birds/+server.js';
import { GET as getObservations } from './api/ebird/observations/+server.js';
import { GET as getSpecies } from './api/ebird/observations/[speciesCode]/+server.js';
import { GET as getTaxonomy } from './api/ebird/taxonomy/+server.js';
import { load as loadHotspot } from './hotspots/[locId]/+page.server.js';
import { load as loadResults } from './results/+page.server.js';
import { load as loadSpecies } from './species/[speciesCode]/+page.server.js';

const searchSpecies = vi.hoisted(() => vi.fn());
vi.mock('#lib/search.js', () => ({ searchSpecies }));

/** Answers by path, with a 404 for everything else. */
let upstream: Record<string, unknown>;
let requested: URL[];

beforeEach(() => {
	upstream = {};
	requested = [];
	vi.stubGlobal('fetch', (url: URL) => {
		requested.push(url);
		const found = url.pathname in upstream;
		return Promise.resolve(
			Response.json(found ? upstream[url.pathname] : {}, { status: found ? 200 : 404 })
		);
	});
});

/** The parts of a request event that the handlers use. */
function createEvent(path: string, params: Record<string, string> = {}) {
	const headers: Record<string, string> = {};
	const setHeaders = (added: Record<string, string>) => void Object.assign(headers, added);
	return { url: new URL(path, 'http://localhost'), params, setHeaders, headers } as never;
}

describe('sightings API', () => {
	it('returns rare birds unless asked for all', async () => {
		upstream['/data/obs/geo/recent/notable'] = ['rare'];
		upstream['/data/obs/geo/recent'] = ['all'];
		const ask = async (query: string) =>
			(
				await getObservations(createEvent(`/?lat=35.8&lng=-78.6${query}`))
			).json() as Promise<unknown>;
		expect(await ask('')).toEqual(['rare']);
		expect(await ask('&scope=notable')).toEqual(['rare']);
		expect(await ask('&scope=all')).toEqual(['all']);
	});

	it('passes the area on within the limits of eBird', async () => {
		upstream['/data/obs/geo/recent/notable'] = [];
		await getObservations(createEvent('/?lat=35.8&lng=-78.6&back=99&dist=500'));
		expect(Object.fromEntries(requested[0].searchParams)).toEqual({
			lat: '35.8',
			lng: '-78.6',
			back: '30',
			dist: '50'
		});
	});

	it('finds the nearest sightings of one species', async () => {
		upstream['/data/nearest/geo/recent/norcar'] = [createObservation()];
		const response = await getSpecies(
			createEvent('/?lat=35.8&lng=-78.6', { speciesCode: 'norcar' })
		);
		expect(await response.json()).toHaveLength(1);
	});
});

describe.each([
	['sightings', getObservations, '/data/obs/geo/recent/notable'],
	['hotspots', getHotspots, '/ref/hotspot/geo']
])('%s API', (_, handler, path) => {
	it('lets browsers and the CDN cache answers', async () => {
		upstream[path] = [];
		const response = await handler(createEvent('/?lat=35.8&lng=-78.6'));
		expect(response.headers.get('cache-control')).toMatch(/s-maxage=300, stale-while-revalidate/);
	});

	it.each(['', '?lat=35', '?lat=abc&lng=1', '?lat=91&lng=0'])(
		'refuses "%s" without bothering eBird',
		async (query) => {
			await expect(async () => handler(createEvent(`/${query}`))).rejects.toMatchObject({
				status: 400
			});
			expect(requested).toEqual([]);
		}
	);
});

describe('hotspot birds API', () => {
	it('has only what is needed to compare them, and is cached', async () => {
		upstream['/data/obs/L2/recent'] = [createObservation()];
		const response = await getHotspotBirds(createEvent('/', { locId: 'L2' }));
		expect(await response.json()).toEqual([
			{ speciesCode: 'norcar', sciName: 'Cardinalis cardinalis' }
		]);
		expect(requested[0].searchParams.get('back')).toBe('30');
		expect(response.headers.get('cache-control')).toContain('s-maxage=300');
	});

	it('refuses what is not a hotspot without bothering eBird', async () => {
		const ask = async () => getHotspotBirds(createEvent('/', { locId: '../x' }));
		await expect(ask).rejects.toMatchObject({ status: 404 });
		expect(requested).toEqual([]);
	});
});

describe('taxonomy API', () => {
	it('has the species that each name counts as, and is cached for a day', async () => {
		const junco = { speciesCode: 'daejun', sciName: 'Junco hyemalis', category: 'species' };
		upstream['/ref/taxonomy/ebird'] = [
			junco,
			{
				...junco,
				speciesCode: 'orejun',
				sciName: 'J. h. oreganus',
				category: 'issf',
				reportAs: 'daejun'
			},
			{ speciesCode: 'duck1', sciName: 'Anatidae (duck sp.)', category: 'spuh' }
		];
		const response = await getTaxonomy(createEvent('/'));
		expect(await response.json()).toEqual({
			'Junco hyemalis': 'daejun',
			'J. h. oreganus': 'daejun',
			'Anatidae (duck sp.)': null
		});
		expect(response.headers.get('cache-control')).toContain('s-maxage=86400');
	});
});

describe('species page', () => {
	it('loads the species and can be cached', async () => {
		upstream['/ref/taxonomy/ebird'] = [{ comName: 'Snow Goose' }];
		const event = createEvent('/', { speciesCode: 'snogoo' });
		expect(await loadSpecies(event)).toEqual({ species: { comName: 'Snow Goose' } });
		expect((event as { headers: object }).headers).toHaveProperty('cache-control');
	});

	it('is not cached when the species does not exist', async () => {
		upstream['/ref/taxonomy/ebird'] = [];
		const event = createEvent('/', { speciesCode: 'zzzzzz' });
		await expect(async () => loadSpecies(event)).rejects.toMatchObject({ status: 404 });
		expect((event as { headers: object }).headers).toEqual({});
	});
});

describe('hotspot page', () => {
	const load = () => loadHotspot(createEvent('/', { locId: 'L2' }));

	beforeEach(() => {
		upstream = {
			'/ref/hotspot/info/L2': {
				name: 'Lake Crabtree',
				latitude: 35.84,
				longitude: -78.79,
				countryName: 'United States',
				subnational1Name: 'North Carolina'
			},
			'/data/obs/L2/recent': createSightings(),
			'/product/lists/L2': [
				{ subId: 'S2', numSpecies: 34, isoObsDate: '2026-12-31 08:00', userDisplayName: 'Jo Doe' }
			],
			'/product/spplist/L2': ['snogoo', 'baleag']
		};
	});

	it('combines everything about the hotspot', async () => {
		expect(await load()).toMatchObject({
			totalSpecies: 2,
			observations: { length: 3 },
			hotspot: { name: 'Lake Crabtree', region: 'North Carolina, United States', lat: 35.84 }
		});
	});

	it('does not send the names of observers to the browser', async () => {
		expect(JSON.stringify(await load())).not.toContain('Jo Doe');
	});

	it('is not found when eBird does not know it', async () => {
		delete upstream['/ref/hotspot/info/L2'];
		await expect(load()).rejects.toMatchObject({ status: 404 });
	});
});

describe('search results page', () => {
	it('searches for the trimmed query', async () => {
		searchSpecies.mockResolvedValue({ hits: [], nbHits: 0 });
		expect(await loadResults(createEvent('/?search=%20jay%20'))).toMatchObject({ query: 'jay' });
		expect(searchSpecies).toHaveBeenCalledWith('jay', 60);
	});

	it.each(['/', '/?search=', '/?search=%20'])('needs a query: %s', async (path) => {
		await expect(async () => loadResults(createEvent(path))).rejects.toMatchObject({ status: 400 });
	});
});
