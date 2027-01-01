import { lifeList } from '#lib/state/life-list.svelte.js';
import { userLocation } from '#lib/state/user-location.svelte.js';
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { render } from 'vitest-browser-svelte';
import {
	RALEIGH,
	createObservation,
	createSightings,
	hoursAgo
} from '../../tests/support/fixtures.ts';
import Page from './+page.svelte';

vi.mock('#lib/components/maps/PlacesMap.svelte', async () => ({
	default: (await import('../../tests/support/FakeMap.svelte')).default
}));
vi.mock('#lib/components/SearchBar.svelte', async () => ({
	default: (await import('../../tests/support/FakeMap.svelte')).default
}));
const fetchPlaces = vi.hoisted(() =>
	vi.fn<(endpoint: string, center: object, params: Record<string, string>) => Promise<unknown>>()
);
vi.mock('#lib/places-api.js', () => ({ fetchPlaces }));

let locate: MockInstance<typeof userLocation.locate>;

beforeEach(() => {
	fetchPlaces.mockReset().mockResolvedValue([]);
	locate = vi.spyOn(userLocation, 'locate').mockResolvedValue(RALEIGH);
	vi.spyOn(console, 'error').mockImplementation(() => {});
	lifeList.clear();
	lifeList.loaded = true;
});

const renderHome = (trending: object[]) => render(Page, { data: { trending } } as never);

it('shows trending searches', async () => {
	const screen = await renderHome([{ speciesCode: 'snoowl1', comName: 'Snowy Owl' }]);
	await expect.element(screen.getByRole('heading', { name: 'Trending searches' })).toBeVisible();
	await expect
		.element(screen.getByRole('link', { name: 'Snowy Owl' }))
		.toHaveAttribute('href', '/species/snoowl1');
	await expect.element(screen.getByText('Popular birds')).not.toBeInTheDocument();
});

it('does not call it trending without enough searches', async () => {
	const screen = await renderHome([]);
	await expect.element(screen.getByRole('heading', { name: 'Popular birds' })).toBeVisible();
	await expect.element(screen.getByRole('link', { name: 'Blue Jay' })).toBeVisible();
	await expect.element(screen.getByText('Trending searches')).not.toBeInTheDocument();
});

describe('birds nearby that are new for the visitor', () => {
	const heading = { name: 'New for you nearby' };
	const searches = () => fetchPlaces.mock.calls.filter(([, , params]) => params.scope === 'all');
	/** The map asks for rare birds, which is not what these tests are about. */
	const answer = (result: () => Promise<unknown>) =>
		fetchPlaces.mockImplementation((_, __, { scope }) =>
			scope === 'all' ? result() : Promise.resolve([])
		);

	it('asks for a life list first, without bothering eBird', async () => {
		const screen = await renderHome([]);
		await expect
			.element(screen.getByRole('link', { name: 'Add your life list' }))
			.toHaveAttribute('href', '/life-list');
		await expect.poll(() => fetchPlaces.mock.calls.length).toBe(1);
		expect(searches()).toEqual([]);
	});

	it('lists them newest first, and leads to all of them on the map', async () => {
		lifeList.add([['snogoo', 'Anser caerulescens']]);
		answer(() =>
			Promise.resolve([...createSightings().slice(1), createObservation({ obsDt: hoursAgo(5) })])
		);
		const screen = await renderHome([]);
		const section = screen.getByRole('region', heading);
		await expect.element(section.getByRole('listitem').first()).toBeVisible();
		expect(
			section
				.getByRole('listitem')
				.elements()
				.map((e) => e.textContent)
		).toEqual([
			expect.stringMatching(/Northern Cardinal\s+Lake Johnson · 5 hours ago/),
			expect.stringMatching(/Bald Eagle\s+Lake Crabtree · 2 days ago/)
		]);

		const link = section.getByRole('link', { name: 'See all on the map' });
		await expect.element(link).toHaveAttribute('href', '/notable?scope=all');
		link.element().addEventListener('click', (event) => event.preventDefault());
		await link.click();
		expect(lifeList.onlyNew).toBe(true);
	});

	it('shows five at most', async () => {
		lifeList.add([['snogoo', 'Anser caerulescens']]);
		answer(() =>
			Promise.resolve(
				Array.from({ length: 8 }, (_, i) => createObservation({ speciesCode: `bird${i}` }))
			)
		);
		const screen = await renderHome([]);
		const items = screen.getByRole('region', heading).getByRole('listitem');
		await expect.poll(() => items.elements().length).toBe(5);
	});

	it('says so when there is nothing new', async () => {
		lifeList.add([['snogoo', 'Anser caerulescens']]);
		const screen = await renderHome([]);
		await expect.element(screen.getByText(/You have seen every bird/)).toBeVisible();
	});

	it.each([
		['the location is unknown', () => locate.mockResolvedValue(null)],
		['eBird does not answer', () => answer(() => Promise.reject(new Error()))]
	])('stays away when %s', async (_, arrange) => {
		lifeList.add([['snogoo', 'Anser caerulescens']]);
		arrange();
		const screen = await renderHome([]);
		await expect.element(screen.getByRole('heading', heading)).not.toBeInTheDocument();
		await expect.element(screen.getByRole('heading', { name: 'Popular birds' })).toBeVisible();
	});
});
