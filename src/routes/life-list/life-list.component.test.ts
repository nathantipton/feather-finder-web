import {
	clearPastSightings,
	loadPastSightings,
	savePastSightings
} from '#lib/state/past-sightings.js';
import { createPastSighting } from '../../../tests/support/fixtures.ts';
import { lifeList } from '#lib/state/life-list.svelte.js';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';

const codes = {
	'Anser caerulescens': 'snogoo',
	'Junco hyemalis': 'daejun',
	'Anatidae (duck sp.)': null
};
const CSV = `Common Name,Scientific Name
Snow Goose,Anser caerulescens
Dark-eyed Junco,Junco hyemalis
duck sp.,Anatidae (duck sp.)
Old Bird,Oldname birdus`;

const fetch = vi.fn<typeof globalThis.fetch>();
let stop: () => void;

beforeEach(async () => {
	await clearPastSightings();
	localStorage.clear();
	stop = lifeList.load();
	fetch.mockReset().mockImplementation(() => Promise.resolve(Response.json(codes)));
	vi.stubGlobal('fetch', fetch);
	vi.spyOn(console, 'error').mockImplementation(() => {});
	return () => stop();
});

async function choose(name: string, content: string) {
	const screen = await render(Page);
	await screen.getByLabelText('eBird data file').upload(new File([content], name));
	return screen;
}

it('adds the birds to those already there, and says what was left out', async () => {
	lifeList.add([
		['snogoo', 'Anser caerulescens'],
		['baleag', 'Haliaeetus leucocephalus']
	]);
	const { getByText } = await choose('MyEBirdData.csv', CSV);
	await expect.element(getByText('Found 2 birds, 1 new to your list')).toBeVisible();
	await expect.element(getByText('You have seen 3 birds')).toBeVisible();
	await getByText(/1 skipped/).click();
	await expect.element(getByText('duck sp.')).toBeVisible();
	await getByText(/1 not recognized/).click();
	await expect.element(getByText('Old Bird')).toBeVisible();
});

it('does not send anything from the file', async () => {
	const { getByText } = await choose('MyEBirdData.csv', CSV);
	await expect.element(getByText('You have seen 2 birds')).toBeVisible();
	expect(fetch.mock.calls).toEqual([['/api/ebird/taxonomy']]);
});

it.each([
	['ebird.zip', 'PK', /Unzip this file first/],
	['budget.csv', 'Item,Price\nSeed,12', /doesn't look like a file from eBird/]
])('explains what is wrong with %s', async (name, content, message) => {
	const { getByText } = await choose(name, content);
	await expect.element(getByText(message)).toBeVisible();
	expect(lifeList.size).toBe(0);
});

it('can be tried again after a failure', async () => {
	fetch.mockResolvedValueOnce(new Response('{}', { status: 502 }));
	const screen = await choose('MyEBirdData.csv', CSV);
	await expect.element(screen.getByText(/couldn't read your birds/)).toBeVisible();
	await screen.getByLabelText('eBird data file').upload(new File([CSV], 'MyEBirdData.csv'));
	await expect.element(screen.getByText('You have seen 2 birds')).toBeVisible();
});

it('keeps when birds were seen, once for every checklist', async () => {
	const row = (count: number) =>
		`Submission ID,Common Name,Scientific Name,Count,Location ID,Location,Latitude,Longitude,Date
		S9,Snow Goose,Anser caerulescens,${count},L1,Lake,35,-78,2024-05-01`.replace(/\n\s+/, '\n');
	const { getByLabelText } = await choose('MyEBirdData.csv', row(1));
	await expect.poll(() => loadPastSightings('snogoo')).toMatchObject([{ count: 1 }]);
	await getByLabelText('eBird data file').upload(new File([row(7)], 'MyEBirdData.csv'));
	await expect.poll(() => loadPastSightings('snogoo')).toMatchObject([{ subId: 'S9', count: 7 }]);
	expect(await loadPastSightings('daejun')).toEqual([]);
});

it('lists the birds, with when and where they were seen', async () => {
	await savePastSightings([
		createPastSighting({ comName: 'Snow Goose (Blue)', date: '2023-02-03' }),
		createPastSighting({ subId: 'S2', locId: 'L2', locName: 'Old Pond', date: '2024-01-05' })
	]);
	// The goose was saved before common names were kept.
	localStorage.setItem('life-list', '[["snogoo","Anser caerulescens"]]');
	stop();
	stop = lifeList.load();
	lifeList.add([['daejun', 'Junco hyemalis']], [['daejun', 'Dark-eyed Junco']]);

	const { getByRole, getByText } = await render(Page);
	const birds = getByRole('region', { name: 'Your birds' });
	await expect.element(birds.getByText('Snow Goose', { exact: true })).toBeVisible();
	await expect.element(getByText('Old Pond')).not.toBeVisible();
	await birds.getByText('Snow Goose', { exact: true }).click();
	await expect.element(getByText('Old Pond')).toBeVisible();
	await expect.element(getByText('Lake Johnson')).toBeVisible();
	await birds.getByText('Dark-eyed Junco').click();
	await expect.element(getByText('You marked this bird as seen.')).toBeVisible();
});

it('finds a bird on a long list', async () => {
	lifeList.add(
		Array.from({ length: 12 }, (_, i) => [`bird${i}`, `Avis ${'abcdefghijkl'[i]}`] as const).map(
			([code, name]) => [code, name]
		),
		[['bird11', 'Zebra Dove']]
	);
	const { getByRole, getByText, getByLabelText } = await render(Page);
	await expect.element(getByText('Zebra Dove')).not.toBeInTheDocument();
	await getByRole('button', { name: 'Show all 12' }).click();
	await expect.element(getByText('Zebra Dove')).toBeVisible();
	await getByLabelText('Find a bird on your list').fill('zebra');
	await expect.element(getByText('Avis a')).not.toBeInTheDocument();
	await expect.element(getByText('Zebra Dove')).toBeVisible();
});

it('asks before clearing the list', async () => {
	await savePastSightings([createPastSighting()]);
	lifeList.add([['snogoo', 'Anser caerulescens']]);
	const { getByRole } = await render(Page);
	await getByRole('button', { name: 'Clear list' }).click();
	expect(lifeList.size).toBe(1);
	await getByRole('button', { name: 'Yes, remove all' }).click();
	expect(lifeList.size).toBe(0);
	expect(localStorage.getItem('life-list')).toBe('[]');
	await expect.poll(() => loadPastSightings('snogoo')).toEqual([]);
});

it('remembers the list, and treats subspecies as seen but never hybrids as new', () => {
	lifeList.add([['daejun', 'Junco hyemalis']]);
	stop();
	stop = lifeList.load();
	expect(lifeList.size).toBe(1);
	expect(lifeList.isNew({ speciesCode: 'orejun', sciName: 'Junco hyemalis' })).toBe(false);
	expect(lifeList.isNew({ speciesCode: 'x1', sciName: 'Anser anser x Branta canadensis' })).toBe(
		false
	);
	expect(lifeList.isNew({ speciesCode: 'baleag', sciName: 'Haliaeetus leucocephalus' })).toBe(true);
});

it('survives damaged storage', () => {
	localStorage.setItem('life-list', '{"oops"');
	stop();
	stop = lifeList.load();
	expect(lifeList.size).toBe(0);
});

it('says so when the browser refuses to save', async () => {
	vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
		throw new DOMException('', 'QuotaExceededError');
	});
	const { getByText } = await choose('MyEBirdData.csv', CSV);
	await expect.element(getByText("Your browser didn't let us save your list")).toBeVisible();
	await expect.element(getByText('You have seen 2 birds')).toBeVisible();
});
