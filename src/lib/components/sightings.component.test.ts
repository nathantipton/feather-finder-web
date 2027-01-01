import { groupByBird, groupByNewest } from '#lib/utilities/places.js';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createObservation, hoursAgo } from '../../../tests/support/fixtures.ts';
import BirdPlaces from './BirdPlaces.svelte';
import SightingList from './SightingList.svelte';
import SightingPopup from './SightingPopup.svelte';

const createPlaces = (count: number) =>
	groupByNewest(
		Array.from({ length: count }, (_, index) =>
			createObservation({
				locId: `L${index}`,
				locName: `Place ${index}`,
				subId: `S${index}`,
				obsDt: hoursAgo(index + 2)
			})
		)
	);

describe('SightingList', () => {
	it('describes each sighting and links to its checklist', async () => {
		const [place] = groupByNewest([
			createObservation({ obsDt: hoursAgo(3), howMany: undefined, obsValid: false, subId: 'S7' }),
			createObservation({ obsDt: hoursAgo(4), subId: 'S8' })
		]);
		const screen = await render(SightingList, { sightings: place.sightings });
		await expect
			.element(screen.getByRole('listitem'))
			.toMatchTextContent(/Present · 3 hours ago · 2 reports · unconfirmed/);
		await expect
			.element(screen.getByRole('link', { name: '3 hours ago' }))
			.toHaveAttribute('href', 'https://ebird.org/checklist/S7');
		await expect
			.element(screen.getByRole('link', { name: 'Northern Cardinal' }))
			.toHaveAttribute('href', '/species/norcar');
	});
});

describe('BirdPlaces', () => {
	it('folds long lists', async () => {
		const [bird] = groupByBird(createPlaces(5));
		const screen = await render(BirdPlaces, { bird, onselect: () => {} });
		expect(screen.getByRole('listitem').elements()).toHaveLength(3);
		await screen.getByRole('button', { name: '+2 more places' }).click();
		expect(screen.getByRole('listitem').elements()).toHaveLength(5);
		await screen.getByRole('button', { name: 'Show less' }).click();
		expect(screen.getByRole('listitem').elements()).toHaveLength(3);
	});

	it('reports which place was chosen', async () => {
		const [bird] = groupByBird(createPlaces(2));
		const onselect = vi.fn();
		const screen = await render(BirdPlaces, { bird, onselect });
		await screen.getByRole('button', { name: 'Place 1' }).click();
		expect(onselect).toHaveBeenCalledWith(expect.objectContaining({ id: 'L1' }));
	});
});

describe('SightingPopup', () => {
	const [first, second] = createPlaces(2);

	it('uses the share sheet when there is one', async () => {
		const share = vi.fn(() => Promise.resolve());
		vi.stubGlobal('navigator', { share });
		const screen = await render(SightingPopup, { place: first });
		await screen.getByRole('button', { name: 'Share' }).click();
		expect(share).toHaveBeenCalledWith(
			expect.objectContaining({ text: 'Northern Cardinal at Place 0, 2 hours ago.' })
		);
	});

	it('copies otherwise, and only says so for that place', async () => {
		const writeText = vi.fn(() => Promise.resolve());
		vi.stubGlobal('navigator', { clipboard: { writeText } });
		const screen = await render(SightingPopup, { place: first });
		await screen.getByRole('button', { name: 'Share' }).click();
		await expect.element(screen.getByRole('button', { name: 'Copied' })).toBeVisible();
		expect(writeText).toHaveBeenCalledWith(expect.stringContaining('at Place 0'));

		await screen.rerender({ place: second });
		await expect.element(screen.getByRole('button', { name: 'Share' })).toBeVisible();
	});
});
