import { describe, expect, it, vi } from 'vitest';
import { fetchPlaces } from './places-api.js';

const respond = (body: unknown, status = 200) => {
	const fetch = vi.fn<typeof globalThis.fetch>(() =>
		Promise.resolve(Response.json(body, { status }))
	);
	vi.stubGlobal('fetch', fetch);
	return fetch;
};

describe('fetchPlaces', () => {
	it('rounds the position, which is all the precision that should leave the browser', async () => {
		const fetch = respond([{ id: 1 }]);
		const places = await fetchPlaces('/api', { lat: 35.78123, lng: -78.64987 }, { back: '7' });
		expect(places).toEqual([{ id: 1 }]);
		expect(fetch.mock.calls[0][0]).toBe('/api?back=7&lat=35.78&lng=-78.65');
	});

	it('fails on an error response', async () => {
		respond({}, 502);
		await expect(fetchPlaces('/api', { lat: 0, lng: 0 }, {})).rejects.toThrow('502');
	});
});
