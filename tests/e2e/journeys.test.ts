import type { Page } from '@playwright/test';
import { countPixels, expect, test } from './fixtures.ts';

// Only whole journeys and what needs a real map or a production build belong here.
// Details are covered by the faster tests next to the code.

const RECENT = '#dc2626';

async function chooseTheme(page: Page, name: string) {
	await page.getByRole('button', { name: 'Change theme' }).click();
	await page.getByRole('menuitemradio', { name }).click();
}

/** What eBird sends to someone who has only seen a goose. */
const EXPORT = Buffer.from(
	'Submission ID,Common Name,Scientific Name,Count,Location ID,Location,Latitude,Longitude,Date\n' +
		'S9,Snow Goose,Anser caerulescens,4,L9,Old Pond,35.7,-78.7,2024-01-05\n'
);

test('planning a trip: from the home page to a hotspot and its birds', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: /Birding hotspots/ }).click();
	await expect(page.getByTitle('Show on map')).toHaveText(['Lake Crabtree', 'Lake Johnson']);

	await page.getByRole('link', { name: 'See birds' }).first().click();
	await expect(page.getByRole('heading', { name: 'Lake Crabtree' })).toBeVisible();
	await page.getByRole('link', { name: 'Bald Eagle' }).click();
	await expect(page).toHaveTitle(/Bald Eagle/);
	await expect(page.getByText('1 place in view')).toBeVisible();
});

test('chasing a rare bird: from the list to the map and back', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: 'Sightings', exact: true }).click();
	await page.getByTitle('Show on map').first().click();
	await page.getByRole('button', { name: 'Lake Crabtree' }).first().click();

	const popup = page.locator('.mapboxgl-popup');
	await expect(popup.getByRole('heading', { name: 'Lake Crabtree' })).toBeVisible();
	await expect(page).toHaveURL(/zoom=1[2-9]/);
	await popup.getByRole('button', { name: /close/i }).click();
	await expect(popup).toHaveCount(0);

	// The map moved twice, which must not get in the way of going back.
	await page.goBack();
	await expect(page).toHaveURL('/');
});

test('looking up a bird, and zooming out to its heatmap', async ({ page }) => {
	await page.goto('/');
	const search = page.getByRole('combobox').first();
	await search.fill('goose');
	await expect(page.getByRole('option', { name: /Snow Goose/ })).toBeVisible();
	await search.press('ArrowDown');
	await search.press('Enter');
	await expect(page).toHaveURL(/\/species\/snogoo/);

	const legend = page.getByLabel('Map legend');
	await expect(legend).toContainText('Last 24 hours');
	for (const zoom of [/zoom=8\.00/, /zoom=7\.00/]) {
		await page.getByRole('button', { name: 'Zoom out' }).click();
		await expect(page).toHaveURL(zoom);
	}
	await expect(legend).toContainText('Fewer sightings');
});

test('finding a new bird: from an eBird export to the home page and the map', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: 'Life list', exact: true }).click();
	await page.getByLabel('eBird data file').setInputFiles({
		name: 'MyEBirdData.csv',
		mimeType: 'text/csv',
		buffer: EXPORT
	});
	await expect(page.getByText('You have seen 1 bird')).toBeVisible();
	await page.getByRole('link', { name: 'Find birds that are new for you' }).click();
	await expect(page.getByTitle('Show on map')).toHaveText(['Bald Eagle']);

	// A full reload, so the list has to come from storage.
	await page.goto('/');
	const section = page.getByRole('region', { name: 'New for you nearby' });
	await expect(section.getByRole('listitem')).toHaveText([/Bald Eagle/]);
	await section.getByRole('link', { name: 'See all on the map' }).click();
	await expect(page.getByRole('radio', { name: 'All birds' })).toBeChecked();
	await expect(page.getByTitle('Show on map')).toHaveText(['Bald Eagle']);
});

test('looking back: past sightings of a bird on the map', async ({ page }) => {
	await page.goto('/life-list');
	await page.getByLabel('eBird data file').setInputFiles({
		name: 'MyEBirdData.csv',
		mimeType: 'text/csv',
		buffer: EXPORT
	});
	await expect(page.getByText('You have seen 1 bird')).toBeVisible();
	await page.goto('/species/snogoo');
	await page.getByRole('radio', { name: 'Your sightings' }).click();
	await expect(page.getByText('On 1 checklist at 1 place, first on Jan 5, 2024')).toBeVisible();
	await page.getByTitle('Show on map').click();
	const popup = page.locator('.mapboxgl-popup');
	await expect(popup.getByRole('heading', { name: 'Old Pond' })).toBeVisible();
});

test('moving a list: exported, cleared and imported again', async ({ page }) => {
	await page.goto('/life-list');
	const input = page.getByLabel('eBird data file');
	await input.setInputFiles({ name: 'MyEBirdData.csv', mimeType: 'text/csv', buffer: EXPORT });
	await expect(page.getByText('You have seen 1 bird')).toBeVisible();

	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export list' }).click();
	const path = await (await download).path();
	await page.getByRole('button', { name: 'Clear list' }).click();
	await page.getByRole('button', { name: 'Yes, remove all' }).click();
	await expect(page.getByText('You have seen 1 bird')).toHaveCount(0);

	// Playwright saves downloads without an extension, which doesn't matter for the import.
	await input.setInputFiles(path);
	await expect(page.getByText('Found 1 bird, 1 new to your list')).toBeVisible();
	await page.goto('/species/snogoo');
	await page.getByRole('radio', { name: 'Your sightings' }).click();
	await expect(page.getByText('On 1 checklist at 1 place, first on Jan 5, 2024')).toBeVisible();
});

test('exploring: dragging the map loads what comes into view', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/api/ebird/')) requests.push(request.url());
	});
	await page.goto('/notable?lat=35.78&lng=-78.72&zoom=11');
	await expect(page.getByText('2 birds in view')).toBeVisible();
	await expect.poll(() => countPixels(page, RECENT)).toBeGreaterThan(50);
	const before = requests.length;

	await page.mouse.move(1200, 500);
	await page.mouse.down();
	await page.mouse.move(420, 500, { steps: 10 });
	await page.mouse.up();
	await expect.poll(() => requests.length).toBeGreaterThan(before);
	await expect(page.getByText(/No sightings in this part of the map/)).toBeVisible();
});

test('markers are drawn, also after switching the theme', async ({ page }) => {
	await page.goto('/notable?lat=35.78&lng=-78.72&zoom=11');
	await expect.poll(() => countPixels(page, RECENT)).toBeGreaterThan(50);

	const html = page.locator('html');
	await expect(html).toHaveClass(/dark/);
	const light = page.waitForResponse(/navigation-day/);
	await chooseTheme(page, 'Light');
	await light;
	await expect(html).not.toHaveClass(/dark/);
	await expect.poll(() => countPixels(page, RECENT)).toBeGreaterThan(50);
});

test('a chosen theme is kept, until the system is followed again', async ({ page }) => {
	const html = page.locator('html');
	await page.goto('/life-list');
	await expect(html).toHaveClass(/dark/);

	await chooseTheme(page, 'Light');
	await page.reload();
	await expect(html).not.toHaveClass(/dark/);

	await chooseTheme(page, 'System (dark)');
	await expect(html).toHaveClass(/dark/);
	await page.emulateMedia({ colorScheme: 'light' });
	await expect(html).not.toHaveClass(/dark/);
});

test('updating: a link loads the new version, unless it would lose a choice', async ({ page }) => {
	const mark = () => page.evaluate(() => void Object.assign(window, { old: true }));
	const isOld = () => page.evaluate(() => 'old' in window);
	await page.goto('/life-list');
	await page.getByLabel('eBird data file').setInputFiles({
		name: 'MyEBirdData.csv',
		mimeType: 'text/csv',
		buffer: EXPORT
	});
	await mark();

	await page.route('**/_app/version.json', (route) => route.fulfill({ json: { version: 'new' } }));
	const check = page.waitForResponse('**/_app/version.json');
	// As when the app is opened again after a while.
	await page.evaluate(() => {
		document.dispatchEvent(new Event('visibilitychange'));
		window.dispatchEvent(new Event('focus'));
	});
	await (await check).finished();

	await page.getByRole('link', { name: 'Find birds that are new for you' }).click();
	await expect(page.getByTitle('Show on map')).toHaveText(['Bald Eagle']);
	expect(await isOld()).toBe(true);

	await page.getByRole('button', { name: 'New for me' }).click();
	await page.getByRole('link', { name: 'Hotspots', exact: true }).click();
	await expect(page).toHaveURL(/\/hotspots/);
	await expect(page.getByTitle('Show on map').first()).toBeVisible();
	expect(await isOld()).toBe(false);
});

test('sharing: links have a preview without running any scripts', async ({ request }) => {
	const getImage = async (path: string) => {
		const html = await (await request.get(path)).text();
		return html.match(/property="og:image" content="([^"]+)"/)?.[1].replaceAll('&amp;', '&');
	};
	const site = 'https://www.feather-finder.com';
	expect(await getImage('/species/snogoo')).toBe(`${site}/og/species/snogoo`);
	expect(await getImage('/notable?lat=35.7812&lng=-78.72&zoom=9.6')).toBe(
		`${site}/og/notable?lat=35.78&lng=-78.72&zoom=10`
	);
	const general = await getImage('/notable');
	expect(general).toBe(`${site}/og_image_banner.jpg`);
	expect((await request.get(new URL(general!).pathname)).ok()).toBe(true);
	// Without a location there is no map, but the code that draws it has to load in this build.
	const redirect = await request.get('/og/notable', { maxRedirects: 0 });
	expect(redirect.headers().location).toBe('/og_image_banner.jpg');
});

test('the production build is closed where it should be', async ({ page, request, baseURL }) => {
	expect((await request.get('/admin')).status()).toBe(404);
	for (const action of ['sync_region', 'flag_hybrid', 'update_ranking']) {
		const response = await request.post(`/admin?/${action}`, {
			form: {},
			headers: { origin: baseURL!, accept: 'text/html' }
		});
		expect(response.status()).toBe(404);
	}
	await page.goto('/species/zzzzzz');
	await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
});
