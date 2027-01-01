import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

vi.mock('#lib/components/maps/PlacesMap.svelte', async () => ({
	default: (await import('../../tests/support/FakeMap.svelte')).default
}));
vi.mock('#lib/components/SearchBar.svelte', async () => ({
	default: (await import('../../tests/support/FakeMap.svelte')).default
}));
vi.mock('#lib/places-api.js', () => ({ fetchPlaces: () => Promise.resolve([]) }));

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
