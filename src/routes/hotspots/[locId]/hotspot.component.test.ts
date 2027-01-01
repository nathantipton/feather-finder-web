import { lifeList } from '#lib/state/life-list.svelte.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createSightings } from '../../../../tests/support/fixtures.ts';
import Page from './+page.svelte';

const data = {
	backDays: 30,
	totalSpecies: 250,
	observations: [] as ReturnType<typeof createSightings>,
	checklists: [{ subId: 'S2', numSpecies: 34, isoObsDate: '2026-12-31 08:00' }],
	hotspot: { locId: 'L2', name: 'Lake Crabtree', lat: 35.84, lng: -78.79, region: 'Wake' }
};
const renderPage = () => render(Page, { data } as never);

beforeEach(() => {
	data.observations = createSightings().slice(1);
	lifeList.clear();
	lifeList.loaded = true;
});

it('shows and filters the birds', async () => {
	const screen = await renderPage();
	await expect.element(screen.getByRole('heading', { name: 'Lake Crabtree' })).toBeVisible();
	await expect.element(screen.getByText('250')).toBeVisible();
	await screen.getByLabelText('Filter birds').fill('EAGLE');
	await expect.element(screen.getByRole('link', { name: 'Bald Eagle' })).toBeVisible();
	await expect.element(screen.getByRole('link', { name: 'Snow Goose' })).not.toBeInTheDocument();
	await screen.getByLabelText('Filter birds').fill('penguin');
	await expect.element(screen.getByText('No birds match your filter.')).toBeVisible();
});

it('links to directions and the checklists', async () => {
	const screen = await renderPage();
	await expect
		.element(screen.getByRole('link', { name: 'Directions' }))
		.toHaveAttribute('href', expect.stringContaining('destination=35.84,-78.79'));
	await expect
		.element(screen.getByRole('link', { name: '34 species' }))
		.toHaveAttribute('href', 'https://ebird.org/checklist/S2');
});

it('says so when nothing was reported', async () => {
	data.observations = [];
	const screen = await renderPage();
	await expect.element(screen.getByText('No birds reported in the last 30 days.')).toBeVisible();
});

describe('with a life list', () => {
	const goose: [string, string] = ['snogoo', 'Anser caerulescens'];
	const eagle: [string, string] = ['baleag', 'Haliaeetus leucocephalus'];

	it('puts birds that are new for the visitor first', async () => {
		lifeList.add([goose]);
		const screen = await renderPage();
		await expect.element(screen.getByText('1 bird here would be new for you')).toBeVisible();
		const [first, second] = screen.getByRole('listitem').elements();
		expect(first.textContent).toMatch(/Bald Eagle\s+New for you/);
		expect(second.textContent).toContain('Snow Goose');
		expect(second.textContent).not.toContain('New for you');
	});

	it('keeps the count while filtering', async () => {
		lifeList.add([goose]);
		const screen = await renderPage();
		await screen.getByLabelText('Filter birds').fill('goose');
		await expect.element(screen.getByRole('link', { name: 'Bald Eagle' })).not.toBeInTheDocument();
		await expect.element(screen.getByText('1 bird here would be new for you')).toBeVisible();
	});

	it('says so when every bird has been seen', async () => {
		lifeList.add([goose, eagle]);
		const screen = await renderPage();
		await expect.element(screen.getByText('You have seen every bird on this list.')).toBeVisible();
		await expect.element(screen.getByText('New for you')).not.toBeInTheDocument();
	});

	it('invites visitors without one, and marks nothing', async () => {
		const screen = await renderPage();
		await expect
			.element(screen.getByRole('link', { name: 'Add your life list' }))
			.toHaveAttribute('href', '/life-list');
		await expect.element(screen.getByText('New for you')).not.toBeInTheDocument();
	});
});
