import { expect, test, type Page } from '@playwright/test';

const observation = (overrides: Record<string, unknown>) => ({
	speciesCode: 'snogoo',
	comName: 'Snow Goose',
	sciName: 'Anser caerulescens',
	locId: 'L1',
	locName: 'Lake Johnson',
	obsDt: '2026-12-30 08:00',
	howMany: 2,
	lat: 35.76,
	lng: -78.71,
	obsValid: true,
	obsReviewed: false,
	locationPrivate: false,
	subId: 'S1',
	...overrides
});

const notable = [
	observation({}),
	observation({ locId: 'L2', locName: 'Lake Crabtree', obsDt: '2026-12-31 08:00', subId: 'S2' }),
	observation({
		speciesCode: 'baleag',
		comName: 'Bald Eagle',
		locId: 'L2',
		locName: 'Lake Crabtree',
		howMany: undefined,
		subId: 'S3'
	})
];

/** Stands in for eBird, and returns the query of every request the page made. */
async function mockObservations(page: Page, status = 200) {
	const requests: URLSearchParams[] = [];
	await page.route('**/api/ebird/observations*', (route) => {
		requests.push(new URL(route.request().url()).searchParams);
		return route.fulfill({ status, json: status === 200 ? notable : { message: 'nope' } });
	});
	return requests;
}

test.beforeEach(async ({ page }) => {
	// Test runs must not end up in the real statistics.
	await page.route(/google-analytics|googletagmanager|firebase|insights\.algolia/, (route) =>
		route.abort()
	);
});

test('home page links to the main sections', async ({ page }) => {
	await mockObservations(page);
	await page.goto('/');
	await expect(page).toHaveTitle(/Feather Finder/);
	await page.getByRole('link', { name: /Birding hotspots/ }).click();
	await expect(page.getByRole('heading', { name: 'Birding hotspots' })).toBeVisible();
});

test('sightings are grouped by bird, newest first', async ({ page }) => {
	const requests = await mockObservations(page);
	await page.goto('/notable');

	const birds = page.getByTitle('Show on map');
	await expect(birds).toHaveText(['Snow Goose', 'Bald Eagle']);
	await expect(page.getByText('2 birds in view')).toBeVisible();
	await expect(page.getByText('Present')).toBeVisible();
	// Searches snap to a grid, so that they can be shared between visitors.
	expect(requests[0].get('lat')).toBe('35.80');

	const filter = page.getByLabel('Filter by bird or place');
	await filter.fill('eagle');
	await expect(birds).toHaveText(['Bald Eagle']);
	await filter.fill('johnson');
	await expect(birds).toHaveText(['Snow Goose']);
	await expect(page.getByRole('button', { name: 'Lake Crabtree' })).toHaveCount(0);
});

test('choosing a bird narrows the map down to it', async ({ page }) => {
	await mockObservations(page);
	await page.goto('/notable');
	const eagle = page.getByRole('button', { name: 'Bald Eagle' });
	await eagle.click();
	await expect(eagle).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Show all birds' }).click();
	await expect(eagle).toHaveAttribute('aria-pressed', 'false');
});

test('filters are sent to the API and kept in the URL', async ({ page }) => {
	const requests = await mockObservations(page);
	await page.goto('/notable');
	await page.getByLabel('Time period').selectOption('14');
	await page.getByRole('radio', { name: 'All birds' }).click();

	await expect.poll(() => requests.at(-1)?.get('scope')).toBe('all');
	expect(requests.at(-1)?.get('back')).toBe('14');
	await expect(page).toHaveURL(/back=14/);

	await page.reload();
	await expect(page.getByLabel('Time period')).toHaveValue('14');
});

test('choosing a place opens it on the map', async ({ page }) => {
	await mockObservations(page);
	await page.goto('/notable');
	await page.getByRole('button', { name: 'Lake Crabtree' }).first().click();
	const popup = page.locator('.mapboxgl-popup');
	await expect(popup.getByRole('heading', { name: 'Lake Crabtree' })).toBeVisible();
	await expect(popup.getByRole('button', { name: /Share/ })).toBeVisible();

	await popup.getByRole('button', { name: /close/i }).click();
	await expect(popup).toHaveCount(0);
});

test('moving the map does not fill up the browser history', async ({ page }) => {
	await mockObservations(page);
	await page.goto('/');
	await page.getByRole('link', { name: 'Sightings', exact: true }).click();
	await expect(page).toHaveURL(/zoom=9\.00/);
	await page.getByRole('button', { name: 'Zoom in' }).click();
	await expect(page).toHaveURL(/zoom=10\.00/);
	await page.goBack();
	await expect(page).toHaveURL('/');
});

test('bird page shows a heatmap when zoomed out', async ({ page }) => {
	await page.route('**/api/ebird/observations/*', (route) => route.fulfill({ json: notable }));
	const legend = page.getByLabel('Map legend');
	await page.goto('/species/snogoo?lat=35.76&lng=-78.71&zoom=6');
	await expect(legend).toContainText('Fewer sightings');

	// Choosing a place zooms in to where the markers are.
	await page.getByTitle('Show on map').first().click();
	await expect(legend).toContainText('Last 24 hours');
	await expect(page.locator('.mapboxgl-popup')).toBeVisible();
});

test('moving the map loads what comes into view', async ({ page }) => {
	const requests = await mockObservations(page);
	await page.goto('/notable?lat=35.76&lng=-78.71&zoom=11');
	await expect(page.getByText('2 birds in view')).toBeVisible();
	await expect(page.getByText('Loading this area')).toHaveCount(0);
	const before = requests.length;
	expect(before).toBe(1);

	// Zooming in shows less of the same area, so there is nothing to load.
	await page.getByRole('button', { name: 'Zoom in' }).click();
	await expect(page).toHaveURL(/zoom=12\.00/);
	await page.getByRole('button', { name: 'Zoom out' }).click();
	await expect(page).toHaveURL(/zoom=11\.00/);
	await page.waitForTimeout(500);
	expect(requests).toHaveLength(before);

	await page.mouse.move(1200, 400);
	await page.mouse.down();
	await page.mouse.move(450, 400, { steps: 10 });
	await page.mouse.up();
	await expect.poll(() => requests.length).toBeGreaterThan(before);
	await expect(page.getByText(/No sightings in this part of the map/)).toBeVisible();
});

test('offers a retry when eBird is down', async ({ page }) => {
	await mockObservations(page, 502);
	await page.goto('/notable');
	await expect(page.getByText("We couldn't load data from eBird.")).toBeVisible();

	await page.unroute('**/api/ebird/observations*');
	await mockObservations(page);
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByTitle('Show on map')).toHaveCount(2);
});

test('still works when the location is refused', async ({ browser }) => {
	const context = await browser.newContext({ permissions: [] });
	const page = await context.newPage();
	await mockObservations(page);
	await page.goto('/notable');
	await expect(page.getByText("We couldn't get your location")).toBeVisible();
	// The map starts in the middle of the US, where these sightings are not in view.
	await expect(page.getByText(/No sightings in this part of the map/)).toBeVisible();
	await context.close();
});

test('search suggests birds and can be used with the keyboard', async ({ page }) => {
	await page.goto('/results?search=cardinal');
	await expect(page.getByRole('heading', { name: 'Results for "cardinal"' })).toBeVisible();

	const search = page.getByRole('combobox', { name: 'Search for a bird' });
	await search.fill('northern cardinal');
	await expect(page.getByRole('option', { name: /Northern Cardinal/ }).first()).toBeVisible();
	await search.press('ArrowDown');
	await search.press('Enter');
	await expect(page).toHaveURL(/\/species\/norcar/);
	await expect(page.getByRole('heading', { name: 'Northern Cardinal' })).toBeVisible();
});

test('hotspot page shows what was seen there', async ({ page }) => {
	await page.goto('/hotspots/L127235');
	await expect(page.getByRole('heading', { name: 'Pendleton Recreation Area' })).toBeVisible();
	await expect(page.getByText('Species all time')).toBeVisible();
});

test('unknown pages and bad requests are refused', async ({ request }) => {
	expect((await request.get('/species/zzzzzz')).status()).toBe(404);
	expect((await request.get('/hotspots/nope')).status()).toBe(404);
	expect((await request.get('/results')).status()).toBe(400);
	expect((await request.get('/api/ebird/observations?lat=abc&lng=1')).status()).toBe(400);
});

test('answers can be cached, but errors are not', async ({ request }) => {
	const url = '/api/ebird/observations?lat=35.8&lng=-78.6';
	expect((await request.get(url)).headers()['cache-control']).toContain('s-maxage=300');
	expect((await request.get('/species/norcar')).headers()['cache-control']).toContain('s-maxage');
	for (const bad of ['/species/zzzzzz', '/api/ebird/observations?lat=abc&lng=1']) {
		expect((await request.get(bad)).headers()['cache-control'] ?? '').not.toContain('s-maxage');
	}
});

test('admin actions are closed in production', async ({ request, baseURL }) => {
	expect((await request.get('/admin')).status()).toBe(404);
	for (const action of ['sync_region', 'flag_hybrid']) {
		const response = await request.post(`/admin?/${action}`, {
			form: {},
			headers: { origin: baseURL!, accept: 'text/html' }
		});
		expect(response.status()).toBe(404);
	}
});
