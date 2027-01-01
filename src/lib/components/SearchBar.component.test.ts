import { goto } from '$app/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SearchBar from './SearchBar.svelte';

const searchSpecies = vi.hoisted(() => vi.fn<(query: string) => Promise<unknown>>());
vi.mock('#lib/analytics.js', () => ({ trackSpeciesSelected: vi.fn() }));
vi.mock('#lib/search.js', () => ({ searchSpecies }));

const toResults = (...names: string[]) => ({
	hits: names.map((comName) => ({
		objectID: comName,
		speciesCode: comName.toLowerCase().replace(' ', ''),
		comName,
		sciName: 'Avis'
	})),
	nbHits: names.length
});

const onnavigate = vi.fn();

async function setup() {
	const screen = await render(SearchBar, { onnavigate });
	return { ...screen, input: screen.getByRole('combobox') };
}

beforeEach(() => {
	vi.clearAllMocks();
	searchSpecies.mockResolvedValue(toResults('Blue Jay', 'Gray Jay'));
});

it('waits for a pause in typing before it searches', async () => {
	const { input, getByRole } = await setup();
	await input.click();
	await userEvent.keyboard('jay');
	await expect.element(getByRole('option').first()).toMatchTextContent('Blue Jay');
	expect(searchSpecies.mock.calls.map(([query]) => query)).toEqual(['jay']);
});

it('does not search for a single letter', async () => {
	const { input } = await setup();
	await input.fill('j');
	await new Promise((resolve) => setTimeout(resolve, 300));
	expect(searchSpecies).not.toHaveBeenCalled();
});

describe('choosing a bird', () => {
	it('works with the keyboard', async () => {
		const { input, getByRole } = await setup();
		await input.fill('jay');
		await expect.element(getByRole('option').first()).toBeVisible();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await expect
			.element(getByRole('option', { name: /Gray Jay/ }))
			.toHaveAttribute('aria-selected', 'true');
		await userEvent.keyboard('{Enter}');
		expect(goto).toHaveBeenCalledWith('/species/grayjay');
		expect(onnavigate).toHaveBeenCalledOnce();
		await expect.element(input).toHaveValue('');
	});

	it('works with the mouse', async () => {
		const { input, getByRole } = await setup();
		await input.fill('jay');
		await getByRole('option', { name: /Blue Jay/ }).click();
		expect(goto).toHaveBeenCalledWith('/species/bluejay');
	});
});

it('goes to all results when none was chosen', async () => {
	const { input } = await setup();
	await input.fill('blue jay');
	await userEvent.keyboard('{Enter}');
	expect(goto).toHaveBeenCalledWith('/results?search=blue+jay');
});

it('closes the suggestions with Escape', async () => {
	const { input, getByRole } = await setup();
	await input.fill('jay');
	await expect.element(getByRole('listbox')).toBeVisible();
	await userEvent.keyboard('{Escape}');
	await expect.element(getByRole('listbox')).not.toBeInTheDocument();
});

it('ignores a slow answer to an earlier search', async () => {
	let answerFirst: (results: unknown) => void = () => {};
	searchSpecies.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)));
	searchSpecies.mockResolvedValueOnce(toResults('Snowy Owl'));

	const { input, getByRole } = await setup();
	await input.fill('jay');
	await vi.waitFor(() => expect(searchSpecies).toHaveBeenCalledTimes(1));
	await input.fill('owl');
	await expect.element(getByRole('option')).toMatchTextContent('Snowy Owl');
	answerFirst(toResults('Blue Jay'));
	await new Promise((resolve) => setTimeout(resolve, 50));
	await expect.element(getByRole('option')).toMatchTextContent('Snowy Owl');
});

it.each([
	['there are no matches', () => Promise.resolve(toResults()), 'No birds found.'],
	['the search fails', () => Promise.reject(new Error()), 'Search is unavailable right now.']
])('says so when %s', async (_, answer, message) => {
	searchSpecies.mockImplementation(answer);
	const { input, getByText } = await setup();
	await input.fill('jay');
	await expect.element(getByText(message)).toBeVisible();
});

describe('the list of birds', () => {
	async function open() {
		const screen = await setup();
		await screen.input.fill('jay');
		const options = screen.getByRole('option');
		await expect.element(options.first()).toBeVisible();
		return { ...screen, options };
	}

	it('can still be tapped after a phone takes the focus away with its keyboard', async () => {
		const { input, options } = await open();
		(input.element() as HTMLInputElement).blur();
		await new Promise((resolve) => setTimeout(resolve, 50));
		await options.nth(1).click({ timeout: 1000 });
		expect(goto).toHaveBeenCalledWith('/species/grayjay');
	});

	it('closes when something else is pressed', async () => {
		const { options } = await open();
		await userEvent.click(document.body, { position: { x: 600, y: 500 } });
		await expect.element(options.first()).not.toBeInTheDocument();
	});

	it('closes when the focus moves on to something else', async () => {
		const { options } = await open();
		const next = document.body.appendChild(document.createElement('button'));
		next.focus();
		await expect.element(options.first()).not.toBeInTheDocument();
		next.remove();
	});
});
