import sharp from 'sharp';
import { beforeAll, expect, it } from 'vitest';
import { CAPTION_HEIGHT, addCaption } from './preview-image.js';

const GRAY = 0x42;
let map: ArrayBuffer;
beforeAll(async () => {
	const background = { r: GRAY, g: GRAY, b: GRAY };
	const create = { width: 1200, height: 630, channels: 3, background } as const;
	map = new Uint8Array(await sharp({ create }).png().toBuffer()).buffer;
});

/** The brightest point of a part of the picture: 255 where there is white text. */
async function getBrightest(
	image: Buffer,
	left: number,
	top: number,
	width: number,
	height: number
) {
	const { channels } = await sharp(
		await sharp(image).extract({ left, top, width, height }).toBuffer()
	).stats();
	return Math.min(...channels.map(({ max }) => max));
}

it('has the logo and a title, and leaves the map and its credits alone', async () => {
	const image = await addCaption(map, { title: 'Snow Goose', subtitle: 'Last 30 days' });
	expect(await getBrightest(image, 48, 36, 290, 52)).toBeGreaterThan(240);
	expect(await getBrightest(image, 48, 110, 400, 60)).toBeGreaterThan(240);
	const bottom = CAPTION_HEIGHT + 60;
	expect(await getBrightest(image, 0, bottom, 1200, 630 - bottom)).toBeLessThan(GRAY + 4);
});

it('keeps long names within the picture', async () => {
	const title = 'Jordan Game Land, Northeast Creek Marsh and Seasonal Mudflats '.repeat(3);
	const image = await addCaption(map, { title, subtitle: title });
	expect(await getBrightest(image, 1000, 110, 140, 60)).toBeGreaterThan(240);
	expect(await getBrightest(image, 1156, 0, 44, 250)).toBeLessThan(GRAY + 4);
});

it('leaves out names that the font cannot write', async () => {
	const image = await addCaption(map, { title: '葛西臨海公園', subtitle: 'Birding hotspot' });
	expect(await getBrightest(image, 48, 100, 1100, 76)).toBeLessThan(GRAY + 4);
	expect(await getBrightest(image, 48, 190, 300, 32)).toBeGreaterThan(190);
});
