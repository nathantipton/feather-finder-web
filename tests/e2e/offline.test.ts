import { expect, test } from './fixtures.ts';

test.use({ serviceWorkers: 'allow' });

test('out of reach: the life list opens without a connection', async ({ page, context }) => {
	await page.goto('/life-list');
	await page.getByLabel('eBird data file').setInputFiles({
		name: 'MyEBirdData.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(
			'Submission ID,Common Name,Scientific Name,Count,Location ID,Location,Latitude,Longitude,Date\n' +
				'S9,Snow Goose,Anser caerulescens,4,L9,Old Pond,35.7,-78.7,2024-01-05\n'
		)
	});
	await expect(page.getByText('You have seen 1 bird')).toBeVisible();
	await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
	// From here on, pages go through the service worker.
	await page.goto('/');
	await expect(page.getByText("You're offline")).toHaveCount(0);

	await context.setOffline(true);
	await expect(page.getByText("You're offline")).toBeVisible();
	// As when the app is opened from the home screen.
	await page.goto('/');
	await expect(page).toHaveURL('/life-list');
	await expect(page.getByText("You're offline")).toBeVisible();
	await page.getByText('Snow Goose', { exact: true }).click();
	await expect(page.getByText('Old Pond')).toBeVisible();

	await page.getByRole('link', { name: 'Recent sightings near you' }).click();
	await expect(page.getByRole('heading', { name: 'No connection' })).toBeVisible();

	await context.setOffline(false);
	await page.goto('/');
	await expect(page).toHaveURL('/');
	await expect(page.getByText("You're offline")).toHaveCount(0);
});
