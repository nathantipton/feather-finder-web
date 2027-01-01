import { readFileSync } from 'node:fs';
import { PIN_COLORS } from '#lib/utilities/static-map.js';
import { describe, expect, it } from 'vitest';

/** WCAG 2.2 AA minimums. */
const TEXT = 4.5;
const GRAPHICS = 3;

const css = readFileSync(new URL('./layout.css', import.meta.url), 'utf8');

function readTokens(selector: string) {
	const start = css.indexOf(`${selector} {`);
	const block = css.slice(start, css.indexOf('}', start));
	const tokens = Object.fromEntries(
		[...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value])
	);
	return { highlight: tokens.primary, ...tokens, 'marker-1': tokens.primary };
}

function luminance(hex: string) {
	const [r, g, b] = [1, 3, 5]
		.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
		.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
	const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (light + 0.05) / (dark + 0.05);
}

// `surfaces` are the page, card and accent backgrounds, `map` is the land color of the map style.
describe.each([
	{ mode: 'light', selector: ':root', surfaces: ['#ffffff', '#f5f5f5'], map: '#fafafa' },
	{ mode: 'dark', selector: '.dark', surfaces: ['#0a0a0a', '#171717', '#262626'], map: '#424b5b' }
])('$mode theme contrast', ({ selector, surfaces, map }) => {
	const tokens: Record<string, string> = readTokens(selector);

	it('has readable badges, also on hover', () => {
		expect(contrast(tokens['primary-foreground'], tokens.primary)).toBeGreaterThan(TEXT);
		expect(contrast(tokens['primary-foreground'], tokens['primary-hover'])).toBeGreaterThan(TEXT);
	});

	it.each(surfaces)('has readable links on %s', (surface) => {
		expect(contrast(tokens.highlight, surface)).toBeGreaterThan(TEXT);
	});

	it.each(['recent', '1', '2', '3', '4'])('has a visible marker %s on the map', (tone) => {
		const fill = tokens[`marker-${tone}`];
		const outline = tokens[tone === 'recent' ? 'marker-recent-outline' : 'marker-outline'];
		// Either the fill or its outline has to stand out.
		expect(Math.max(contrast(fill, map), contrast(outline, map))).toBeGreaterThan(GRAPHICS);
		expect(contrast(fill, outline)).toBeGreaterThan(GRAPHICS);
	});
});

it.each(['button-from', 'button-to', 'button-from-hover', 'button-to-hover'])(
	'has readable white button labels on %s',
	(name) => {
		const tokens: Record<string, string> = readTokens(':root');
		expect(contrast('#ffffff', tokens[name])).toBeGreaterThan(TEXT);
	}
);

it('has the same marker colors on link previews as on the dark map', () => {
	const tokens: Record<string, string> = readTokens('.dark');
	for (const [tone, color] of Object.entries(PIN_COLORS)) {
		expect(color).toBe(tokens[`marker-${tone}`]);
	}
});
