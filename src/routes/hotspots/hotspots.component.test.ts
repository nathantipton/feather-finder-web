import { lifeList } from '#lib/state/life-list.svelte.js';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { appPage } from '../../../tests/support/app-page.ts';
import { fakeMap } from '../../../tests/support/fake-map.ts';
import { createHotspot } from '../../../tests/support/fixtures.ts';
import Page from './+page.svelte';

vi.mock('#lib/components/maps/PlacesMap.svelte', async () => ({
	default: (await import('../../../tests/support/FakeMap.svelte')).default,
	HEATMAP_MAX_ZOOM: 9
}));

const goose = { speciesCode: 'snogoo', sciName: 'Anser caerulescens' };
const eagle = { speciesCode: 'baleag', sciName: 'Haliaeetus leucocephalus' };
const owl = { speciesCode: 'snoowl1', sciName: 'Bubo scandiacus' };

/** Recent birds by hotspot. The ones that are not here can't be loaded. */
let birds: Record<string, object[]>;
let hotspots: ReturnType<typeof createHotspot>[];
let asked: string[];
let active: number;
let mostActive: number;

beforeEach(() => {
	appPage.url = new URL('http://localhost/?lat=35.78&lng=-78.72&zoom=11');
	lifeList.clear();
	lifeList.loaded = true;
	lifeList.add([['snogoo', 'Anser caerulescens']]);
	hotspots = ['Big Lake', 'Park', 'Pond'].map((locName, index) =>
		createHotspot({ locId: `L${index}`, locName, numSpeciesAllTime: 300 - index })
	);
	birds = { L0: [goose], L1: [goose, eagle], L2: [goose, eagle, owl] };
	asked = [];
	active = mostActive = 0;
	vi.spyOn(console, 'error').mockImplementation(() => {});
	vi.stubGlobal('fetch', async (path: string) => {
		const locId = path.match(/hotspots\/(L\d+)\/birds$/)?.[1];
		if (!locId) return Response.json(hotspots);
		asked.push(locId);
		mostActive = Math.max(mostActive, ++active);
		await wait(10);
		active--;
		return locId in birds ? Response.json(birds[locId]) : new Response('{}', { status: 502 });
	});
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function renderPage() {
	const screen = await render(Page);
	await expect.element(screen.getByText(/in view/)).toBeVisible();
	const names = () =>
		screen
			.getByTitle('Show on map')
			.elements()
			.map((e) => e.textContent?.trim());
	return { ...screen, names };
}

it('shows how many birds are new, without changing the order', async () => {
	const { getByText, getByRole, names } = await renderPage();
	await expect.element(getByText('2 new for you')).toBeVisible();
	await expect.element(getByText('1 new for you')).toBeVisible();
	await expect.element(getByText('Nothing new for you')).toBeVisible();
	await expect.element(getByRole('button', { name: 'All checked' })).toBeDisabled();
	expect(names()).toEqual(['Big Lake', 'Park', 'Pond']);
});

it('can put the most new birds first, and back', async () => {
	const { getByRole, getByText, names } = await renderPage();
	await expect.element(getByText('2 new for you')).toBeVisible();
	const toggle = getByRole('button', { name: 'Most new birds first' });
	await toggle.click();
	await expect.poll(names).toEqual(['Pond', 'Park', 'Big Lake']);
	await toggle.click();
	await expect.poll(names).toEqual(['Big Lake', 'Park', 'Pond']);
});

it('follows the life list without checking again', async () => {
	const { getByText } = await renderPage();
	await expect.element(getByText('2 new for you')).toBeVisible();
	lifeList.add([['snoowl1', 'Bubo scandiacus']]);
	await expect.element(getByText('2 new for you')).not.toBeInTheDocument();
	expect(asked).toHaveLength(3);
});

it('only checks the ten richest by itself, a few at once, and more when asked', async () => {
	hotspots = Array.from({ length: 14 }, (_, i) =>
		createHotspot({ locId: `L${i}`, locName: `Spot ${i}`, numSpeciesAllTime: 100 + i })
	);
	birds = Object.fromEntries(hotspots.map(({ locId }) => [locId, [goose]]));
	const { getByRole } = await renderPage();
	const more = getByRole('button', { name: 'Check 4 more' });
	await expect.element(more).toBeVisible();
	await wait(1200);
	expect(asked.toSorted()).toEqual(Array.from({ length: 10 }, (_, i) => `L${13 - i}`).toSorted());
	expect(mostActive).toBe(3);

	await more.click();
	await expect.element(getByRole('button', { name: 'All checked' })).toBeVisible();
	expect(asked).toHaveLength(14);
	expect(new Set(asked).size).toBe(14);
});

it('does not check places that are only passed on the map', async () => {
	await renderPage();
	await wait(300);
	fakeMap.move({ lat: 35.78, lng: -70, zoom: 11 });
	await wait(1500);
	expect(asked).toEqual([]);
});

it('keeps what it found when a hotspot fails, and only tries again when asked', async () => {
	const pond = birds.L2;
	delete birds.L2;
	const { getByRole, getByText } = await renderPage();
	await expect.element(getByText(/1 hotspot couldn't be checked/)).toBeVisible();
	await expect.element(getByText('1 new for you')).toBeVisible();
	await wait(1200);
	expect(asked).toHaveLength(3);

	birds.L2 = pond;
	await getByRole('button', { name: 'Check 1 more' }).click();
	await expect.element(getByText('2 new for you')).toBeVisible();
	await expect.element(getByText(/couldn't be checked/)).not.toBeInTheDocument();
});

it('asks for a life list first, without bothering eBird', async () => {
	lifeList.clear();
	const { getByRole } = await renderPage();
	await expect.element(getByRole('link', { name: 'Add your life list' })).toBeVisible();
	await wait(1200);
	expect(asked).toEqual([]);
});
