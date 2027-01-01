import { countPixels, expect, test } from './fixtures.ts';

// Only whole journeys and what needs a real map or a production build belong here.
// Details are covered by the faster tests next to the code.

const RECENT = '#dc2626';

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
	await page.getByRole('button', { name: 'Toggle dark mode' }).click();
	await light;
	await expect(html).not.toHaveClass(/dark/);
	await expect.poll(() => countPixels(page, RECENT)).toBeGreaterThan(50);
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
