import { test as base, expect, type Page } from '@playwright/test';

const emptyStyle = {
	version: 8,
	glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
	sources: {},
	layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#424b5b' } }]
};

const searchHit = {
	objectID: 'snogoo',
	speciesCode: 'snogoo',
	comName: 'Snow Goose',
	sciName: 'Anser caerulescens',
	familyComName: 'Test Family'
};

/** Like the normal `test`, but nothing outside this machine can be reached. */
export const test = base.extend<{ fakeNetwork: void }>({
	fakeNetwork: [
		async ({ context }, use) => {
			await context.route(
				(url) => url.hostname !== 'localhost',
				(route) => {
					const url = new URL(route.request().url());
					if (url.pathname.startsWith('/styles/v1/')) return route.fulfill({ json: emptyStyle });
					if (/algolia/.test(url.hostname)) {
						return route.fulfill({
							headers: { 'access-control-allow-origin': '*' },
							json: { results: [{ hits: [searchHit], nbHits: 1 }] }
						});
					}
					return route.abort();
				}
			);
			await use();
		},
		{ auto: true }
	]
});

/** Counts the pixels of the map that have a color, to see what was drawn on it. */
export async function countPixels(page: Page, hex: string) {
	const image = (await page.locator('.mapboxgl-canvas').screenshot()).toString('base64');
	return page.evaluate(
		async ([source, color]) => {
			const picture = new Image();
			picture.src = `data:image/png;base64,${source}`;
			await picture.decode();
			const canvas = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!;
			canvas.drawImage(picture, 0, 0);
			const { data } = canvas.getImageData(0, 0, picture.width, picture.height);
			const target = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
			let count = 0;
			for (let i = 0; i < data.length; i += 4) {
				if (target.every((value, channel) => Math.abs(data[i + channel] - value) < 5)) count++;
			}
			return count;
		},
		[image, hex]
	);
}

export { expect };
