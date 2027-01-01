import { goto } from '$app/navigation';
import { NEAREST_LIMIT } from '#lib/utilities/area.js';
import type { SpeciesTaxonomy } from '#lib/models/ebird.js';
import { clearPastSightings, savePastSightings } from '#lib/state/past-sightings.js';
import { lifeList } from '#lib/state/life-list.svelte.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { appPage } from '../../tests/support/app-page.ts';
import { fakeMap } from '../../tests/support/fake-map.ts';
import {
	createHotspot,
	createObservation,
	createPastSighting,
	createSightings,
	hoursAgo
} from '../../tests/support/fixtures.ts';
import HotspotsPage from './hotspots/+page.svelte';
import SightingsPage from './notable/+page.svelte';
import SpeciesPage from './species/[speciesCode]/+page.svelte';

const trackSightingOpened = vi.hoisted(() => vi.fn());
vi.mock('#lib/analytics.js', () => ({ trackSightingOpened }));
vi.mock('#lib/components/maps/PlacesMap.svelte', async () => ({
	default: (await import('../../tests/support/FakeMap.svelte')).default,
	HEATMAP_MAX_ZOOM: 9
}));

const START = { lat: 35.78, lng: -78.72, zoom: 11 };
/** Far enough east that nothing from the start is in view. */
const ELSEWHERE = { ...START, lng: -77.6 };

type Answer = (query: URLSearchParams, signal?: AbortSignal | null) => unknown;
let answer: Answer;
let requests: URLSearchParams[];

beforeEach(() => {
	vi.mocked(goto).mockClear();
	lifeList.clear();
	lifeList.loaded = true;
	appPage.url = new URL(`http://localhost/?lat=${START.lat}&lng=${START.lng}&zoom=${START.zoom}`);
	Object.assign(fakeMap, { places: [], fitted: [], focused: undefined });
	answer = createSightings;
	requests = [];
	vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
		const query = new URL(path, 'http://localhost').searchParams;
		requests.push(query);
		const body = await answer(query, init?.signal);
		init?.signal?.throwIfAborted();
		return body instanceof Response ? body : Response.json(body);
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 400));
const mappedIds = () => fakeMap.places.map((place) => place.id);

async function renderSightings() {
	const screen = await render(SightingsPage);
	const birds = screen.getByTitle('Show on map');
	return { ...screen, birds, names: () => birds.elements().map((e) => e.textContent?.trim()) };
}

describe('sightings', () => {
	it('lists each bird once, newest first', async () => {
		const { getByText, names } = await renderSightings();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		expect(names()).toEqual(['Snow Goose', 'Bald Eagle']);
		expect(mappedIds()).toEqual(['L2', 'L1']);
	});

	it('filters the list and the map by bird or place', async () => {
		const { getByLabelText, getByText, names } = await renderSightings();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		const filter = getByLabelText('Filter by bird or place');

		await filter.fill('eagle');
		await expect.poll(names).toEqual(['Bald Eagle']);
		expect(mappedIds()).toEqual(['L2']);

		await filter.fill('johnson');
		await expect.poll(names).toEqual(['Snow Goose']);
		expect(mappedIds()).toEqual(['L1']);

		await filter.fill('penguin');
		await expect.element(getByText('Nothing matches your filter.')).toBeVisible();
	});

	it('narrows the map down to a bird and back', async () => {
		const { getByRole, birds } = await renderSightings();
		const eagle = birds.nth(1);
		await eagle.click();
		await expect.element(eagle).toHaveAttribute('aria-pressed', 'true');
		expect(mappedIds()).toEqual(['L2']);
		expect(fakeMap.fitted).toEqual(['L2']);

		await getByRole('button', { name: 'Show all birds' }).click();
		await expect.poll(mappedIds).toEqual(['L2', 'L1']);
	});

	it('opens a place with every bird that was there', async () => {
		const { getByRole, getByTestId } = await renderSightings();
		await getByRole('button', { name: 'Lake Crabtree' }).first().click();
		expect(fakeMap.focused).toBe('L2');
		await expect.element(getByTestId('popup')).toMatchTextContent(/Snow Goose.*Bald Eagle/);
	});

	it('starts over when other birds or another period are asked for', async () => {
		const { getByRole, getByLabelText, getByText } = await renderSightings();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		await getByRole('radio', { name: 'All birds' }).click();
		await expect.poll(() => requests.at(-1)?.get('scope')).toBe('all');
		await getByLabelText('Time period').selectOptions('14');
		await expect.poll(() => requests.at(-1)?.get('back')).toBe('14');
		expect(requests.at(-1)?.get('scope')).toBe('all');
	});

	it('can start with all birds, and keeps the choice in the address', async () => {
		appPage.url.searchParams.set('scope', 'all');
		const { getByRole } = await renderSightings();
		await expect.poll(() => requests.at(-1)?.get('scope')).toBe('all');
		await getByRole('radio', { name: 'Rare birds' }).click();
		await expect
			.poll(() => (vi.mocked(goto).mock.lastCall?.[0] as URL).searchParams.get('scope'))
			.toBe('notable');
	});

	it('keeps the address up to date without adding history entries', async () => {
		await renderSightings();
		fakeMap.move({ ...START, zoom: 12 });
		await expect
			.poll(() => (vi.mocked(goto).mock.lastCall?.[0] as URL).search)
			.toContain('zoom=12.00');
		for (const [, options] of vi.mocked(goto).mock.calls) {
			expect(options).toMatchObject({ replace: true, shallow: true });
		}
	});
});

describe('birds that are new for the visitor', () => {
	it('hides birds from the life list, without loading again', async () => {
		lifeList.add([['snogoo', 'Anser caerulescens']]);
		const { getByRole, getByText, names } = await renderSightings();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		await getByRole('button', { name: 'New for me' }).click();
		await expect.poll(names).toEqual(['Bald Eagle']);
		expect(mappedIds()).toEqual(['L2']);

		lifeList.add([['baleag', 'Haliaeetus leucocephalus']]);
		await expect.element(getByText(/Nothing new for you/)).toBeVisible();

		await getByRole('button', { name: 'New for me' }).click();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		expect(requests).toHaveLength(1);
	});

	it('points to the life list when it is empty', async () => {
		const { getByRole } = await renderSightings();
		await expect
			.element(getByRole('link', { name: 'Add your life list' }))
			.toHaveAttribute('href', '/life-list');
		await expect.element(getByRole('button', { name: 'New for me' })).not.toBeInTheDocument();
	});
});

describe('loading as the map moves', () => {
	it('only loads what has not been loaded', async () => {
		const { getByText } = await renderSightings();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		expect(requests).toHaveLength(1);

		fakeMap.move({ ...START, zoom: 12 });
		await settle();
		expect(requests).toHaveLength(1);

		fakeMap.move(ELSEWHERE);
		await expect.poll(() => requests.length).toBe(2);
		await expect.element(getByText(/No sightings in this part of the map/)).toBeVisible();

		fakeMap.move(START);
		await expect.element(getByText('2 birds in view')).toBeVisible();
		await settle();
		expect(requests).toHaveLength(2);
	});

	it('leaves the list alone when the map moves by itself', async () => {
		const { getByText } = await renderSightings();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		fakeMap.move(ELSEWHERE, false);
		await settle();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		expect(requests).toHaveLength(1);
	});

	it('keeps what had arrived when the map moves during loading', async () => {
		// At this zoom it takes several searches. All but the last one answer.
		appPage.url.searchParams.set('zoom', '9');
		answer = (_, signal) =>
			requests.length < 4
				? createSightings()
				: new Promise((_, reject) =>
						signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))
					);
		const { getByText } = await renderSightings();
		await expect.poll(() => requests.length).toBeGreaterThanOrEqual(4);
		await settle();

		answer = () => [];
		fakeMap.move(START);
		await expect.element(getByText('2 birds in view')).toBeVisible();
	});

	it('asks for smaller areas of all birds, as only the latest of each is returned', async () => {
		const { getByRole, getByText } = await renderSightings();
		await getByRole('radio', { name: 'All birds' }).click();
		await expect.poll(() => requests.at(-1)?.get('scope')).toBe('all');
		await expect.element(getByText('2 birds in view')).toBeVisible();
		const before = requests.length;
		fakeMap.move({ ...START, zoom: 13 });
		await expect.poll(() => requests.length).toBeGreaterThan(before);
		expect(Number(requests.at(-1)?.get('dist'))).toBeLessThan(
			Number(requests[before - 1].get('dist'))
		);
	});

	it('limits the searches for a huge view, and says so', async () => {
		appPage.url.searchParams.set('zoom', '5');
		const { getByText } = await renderSightings();
		await expect.element(getByText('Zoom in to see everything here')).toBeVisible();
		expect(requests).toHaveLength(8);
	});
});

describe('when loading fails', () => {
	const fail = () => new Response('{}', { status: 502 });

	it('offers to try again', async () => {
		answer = fail;
		const { getByRole, getByText } = await renderSightings();
		await expect.element(getByText("We couldn't load data from eBird.")).toBeVisible();
		answer = createSightings;
		await getByRole('button', { name: 'Try again' }).click();
		await expect.element(getByText('2 birds in view')).toBeVisible();
	});

	it('keeps what was loaded before', async () => {
		const { getByRole, getByText } = await renderSightings();
		await expect.element(getByText('2 birds in view')).toBeVisible();
		answer = fail;
		fakeMap.move({ ...START, lng: -78.6 });
		fakeMap.move({ ...START, lng: -78.5, zoom: 10 });
		await expect.element(getByRole('button', { name: 'Loading failed. Try again' })).toBeVisible();
		expect(mappedIds()).toEqual(['L2', 'L1']);
	});
});

describe('where the map starts', () => {
	const locate = (outcome: 'found' | 'refused') =>
		vi
			.spyOn(navigator.geolocation, 'getCurrentPosition')
			.mockImplementation((success, error) =>
				outcome === 'found'
					? success({ coords: { latitude: 35.78, longitude: -78.72 } } as GeolocationPosition)
					: error?.({ code: 1 } as GeolocationPositionError)
			);

	it('explains what to do without a location', async () => {
		appPage.url = new URL('http://localhost/');
		locate('refused');
		const { getByText } = await renderSightings();
		await expect.element(getByText("We couldn't get your location")).toBeVisible();
		// The middle of the US.
		await expect.poll(() => requests.length).toBeGreaterThan(0);
		expect(Number(requests[0].get('lat'))).toBeCloseTo(39.8, 0);
	});

	it('uses the location of the visitor, unless the address has one', async () => {
		const spy = locate('found');
		await renderSightings();
		expect(spy).not.toHaveBeenCalled();

		appPage.url = new URL('http://localhost/');
		requests = [];
		await renderSightings();
		await expect.poll(() => requests.length).toBeGreaterThan(0);
		expect(spy).toHaveBeenCalledOnce();
		expect(Number(requests[0].get('lat'))).toBeCloseTo(35.8, 0);
	});
});

describe('a single species', () => {
	const species = {
		speciesCode: 'snogoo',
		comName: 'Snow Goose',
		sciName: 'Anser caerulescens',
		familyComName: 'Ducks, Geese, and Waterfowl'
	} as SpeciesTaxonomy;
	const renderSpecies = () => render(SpeciesPage, { data: { species } } as never);

	it('needs one search when eBird returned all there is', async () => {
		const { getByText } = await renderSpecies();
		await expect.element(getByText('2 places in view')).toBeVisible();
		fakeMap.move(ELSEWHERE);
		await settle();
		expect(requests).toHaveLength(1);
		expect(requests[0].has('dist')).toBe(false);
	});

	it('searches on from where a full answer stopped', async () => {
		// As many results as eBird returns at most, none more than a few kilometres away.
		const full = Array.from({ length: NEAREST_LIMIT }, (_, index) =>
			createObservation({ subId: `S${index}`, obsDt: hoursAgo(2), lat: 35.8, lng: -78.72 })
		);
		answer = () => (requests.length === 1 ? full : []);
		await renderSpecies();
		await expect.poll(() => requests.length).toBe(2);
	});

	it('can be marked as seen and back', async () => {
		const { getByRole } = await renderSpecies();
		const toggle = getByRole('button', { name: 'Seen it' });
		await expect.element(toggle).toHaveAttribute('aria-pressed', 'false');
		await toggle.click();
		await expect.element(toggle).toHaveAttribute('aria-pressed', 'true');
		expect(lifeList.has(species)).toBe(true);
		await toggle.click();
		await expect.element(toggle).toHaveAttribute('aria-pressed', 'false');
		expect(lifeList.size).toBe(0);
	});

	describe('that the visitor has seen', () => {
		beforeEach(async () => {
			await clearPastSightings();
			lifeList.add([['snogoo', 'Anser caerulescens']]);
		});

		async function renderPast() {
			const screen = await renderSpecies();
			await screen.getByRole('radio', { name: 'Your sightings' }).click();
			return screen;
		}

		it('has their sightings on the map and in the list', async () => {
			const blue = { sciName: 'Anser caerulescens (blue form)', comName: 'Snow Goose (blue form)' };
			await savePastSightings([
				createPastSighting(),
				createPastSighting({ subId: 'S2', date: '2025-02-10', count: undefined, ...blue }),
				createPastSighting({ subId: 'S3', date: '2026-03-01', locId: 'L2', locName: 'Far Away' }),
				createPastSighting({ speciesCode: 'baleag', locId: 'L3' })
			]);
			const { getByText, getByTitle, getByRole, getByTestId } = await renderPast();
			await expect
				.element(getByText('On 3 checklists at 2 places, first on Jan 5, 2024'))
				.toBeVisible();
			expect(mappedIds()).toEqual(['L2', 'L1']);
			expect(fakeMap.fitted).toEqual(['L2', 'L1']);
			await expect
				.element(getByText('Feb 10, 2025 · Present · Snow Goose (blue form)'))
				.toBeVisible();
			await expect
				.element(getByRole('link', { name: 'Mar 1, 2026' }))
				.toHaveAttribute('href', 'https://ebird.org/checklist/S3');

			await getByTitle('Show on map').nth(1).click();
			expect(fakeMap.focused).toBe('L1');
			await expect.element(getByTestId('popup')).toMatchTextContent(/Lake Johnson.*Jan 5, 2024/);
		});

		it('keeps the focus on the chosen tab, and can go back', async () => {
			const { getByRole, getByText } = await renderPast();
			await expect.element(getByRole('radio', { name: 'Your sightings' })).toHaveFocus();
			await getByRole('radio', { name: 'Near you' }).click();
			await expect.element(getByText('2 places in view')).toBeVisible();
		});

		it('explains how to add sightings when only the bird is known', async () => {
			const { getByRole } = await renderPast();
			await expect
				.element(getByRole('link', { name: 'import your eBird data' }))
				.toHaveAttribute('href', '/life-list');
		});

		it('has no such tab for other birds', async () => {
			lifeList.clear();
			const { getByRole, getByText } = await renderSpecies();
			await expect.element(getByText('2 places in view')).toBeVisible();
			await expect.element(getByRole('radio', { name: 'Your sightings' })).not.toBeInTheDocument();
		});
	});

	it('notices when a sighting is opened', async () => {
		const { getByTitle } = await renderSpecies();
		await expect.element(getByTitle('Show on map').first()).toBeVisible();
		expect(trackSightingOpened).not.toHaveBeenCalled();
		await getByTitle('Show on map').first().click();
		await expect.poll(() => trackSightingOpened).toHaveBeenCalledExactlyOnceWith('snogoo');
	});

	it('explains the heatmap when zoomed out', async () => {
		const { getByLabelText } = await renderSpecies();
		const legend = getByLabelText('Map legend');
		await expect.element(legend).toMatchTextContent('Last 24 hours');
		fakeMap.move({ ...START, zoom: 7 });
		await expect.element(legend).toMatchTextContent(/Fewer sightings\s+More/);
	});
});

it('lists the richest hotspots first', async () => {
	answer = () => [
		createHotspot({ locId: 'L1', locName: 'Small Pond', numSpeciesAllTime: 20 }),
		createHotspot({ locId: 'L2', locName: 'Big Lake', numSpeciesAllTime: 1250 })
	];
	const screen = await render(HotspotsPage);
	await expect.element(screen.getByText('2 places in view')).toBeVisible();
	const names = screen.getByTitle('Show on map').elements();
	expect(names.map((e) => e.textContent?.trim())).toEqual(['Big Lake', 'Small Pond']);
	await expect.element(screen.getByText(/1,250 species/)).toBeVisible();
	await expect
		.element(screen.getByRole('link', { name: 'See birds' }).first())
		.toHaveAttribute('href', '/hotspots/L2');
});
