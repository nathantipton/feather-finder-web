import { PREVIEW_SIZE } from '#lib/utilities/static-map.js';
import opentype from 'opentype.js';
import sharp from 'sharp';
import logo from '../../../static/logo_full_white.svg?raw';
import fontUrl from './fonts/Outfit-Bold.ttf?inline';

export interface Caption {
	title: string;
	subtitle: string;
}

const { width, height } = PREVIEW_SIZE;
const MARGIN = 48;
const MAX_WIDTH = width - 2 * MARGIN;
/** The part of the picture at the top that the caption covers. */
export const CAPTION_HEIGHT = 250;

const fontData = Buffer.from(fontUrl.slice(fontUrl.indexOf(',') + 1), 'base64');
const font = opentype.parse(new Uint8Array(fontData).buffer);

/** Whether the font has every character. Without this, missing ones would become empty boxes. */
const canWrite = (text: string) => [...text].every((character) => font.charToGlyphIndex(character));

/** Text as a shape, as the server has no fonts. Long text gets smaller, and is then cut off. */
function drawText(text: string, y: number, size: number, minSize: number, color: string) {
	const measure = (value: string, at: number) => font.getAdvanceWidth(value, at);
	const fitted = Math.max(Math.min(size, (size * MAX_WIDTH) / measure(text, size)), minSize);
	let visible = text;
	while (measure(visible, fitted) > MAX_WIDTH + 1) {
		visible = `${visible.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
	}
	return `<path fill="${color}" d="${font.getPath(visible, MARGIN, y, fitted).toPathData(1)}"/>`;
}

/** Puts the logo and a caption on a picture of a map. The credits at the bottom stay visible. */
export async function addCaption(map: ArrayBuffer, { title, subtitle }: Caption) {
	const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
		<linearGradient id="shade" x2="0" y2="1">
			<stop stop-color="#0a0a0a" stop-opacity=".95"/>
			<stop offset=".7" stop-color="#0a0a0a" stop-opacity=".85"/>
			<stop offset="1" stop-color="#0a0a0a" stop-opacity="0"/>
		</linearGradient>
		<rect width="${width}" height="${CAPTION_HEIGHT + 50}" fill="url(#shade)"/>
		${canWrite(title) ? drawText(title, 168, 76, 44, '#ffffff') : ''}
		${canWrite(subtitle) ? drawText(subtitle, 218, 32, 24, '#d4d4d4') : ''}
	</svg>`;
	const brand = await sharp(Buffer.from(logo)).resize({ height: 52 }).png().toBuffer();
	return sharp(map)
		.composite([{ input: Buffer.from(overlay) }, { input: brand, left: MARGIN, top: 36 }])
		.jpeg({ quality: 85 })
		.toBuffer();
}
