import { beforeEach, expect, it } from 'vitest';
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
