import { beforeEach, expect, it, vi } from 'vitest';
import { getTrendingBirds } from './trending.js';

const birds: Record<string, string> = {
	cardinal: 'Northern Cardinal',
	'northern cardinal': 'Northern Cardinal',
	eagle: 'Bald Eagle',
	jay: 'Blue Jay',
	wren: 'Carolina Wren'
};
const findBestMatches = vi.hoisted(() => vi.fn());
vi.mock('#lib/search.js', () => ({ findBestMatches }));

const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const respond = (counts: Record<string, number>) =>
	fetch.mockImplementation(() =>
		Promise.resolve(
			Response.json({
				searches: Object.entries(counts).map(([search, count]) => ({
					search,
					count,
					nbHits: search in birds ? 1 : 0
				}))
			})
		)
	);

beforeEach(() => {
	fetch.mockReset();
	vi.stubGlobal('fetch', fetch);
	vi.spyOn(console, 'error').mockImplementation(() => {});
	findBestMatches.mockImplementation((queries: string[]) =>
		Promise.resolve(queries.map((q) => birds[q] && { speciesCode: birds[q], comName: birds[q] }))
	);
});

const names = async (limit?: number) => (await getTrendingBirds(limit)).map((b) => b.comName);

it('adds up searches for the same bird, most searched first', async () => {
	respond({ eagle: 6, cardinal: 4, 'northern cardinal': 5, jay: 3 });
	expect(await names()).toEqual(['Northern Cardinal', 'Bald Eagle', 'Blue Jay']);
	expect(await names(1)).toEqual(['Northern Cardinal']);
});

it('leaves out birds with too few searches, and searches without results', async () => {
	respond({ asdf: 50, '': 20, eagle: 3, wren: 2 });
	expect(await names()).toEqual(['Bald Eagle']);
	expect(findBestMatches).toHaveBeenCalledWith(['eagle', 'wren']);
});

it('does not use the admin key when there is one for analytics', async () => {
	respond({});
	await getTrendingBirds();
	expect(fetch.mock.calls[0][1].headers).toMatchObject({
		'X-Algolia-API-Key': 'test-analytics-key'
	});
});

it('stays within the week that Algolia keeps', async () => {
	respond({});
	await getTrendingBirds();
	const { searchParams } = new URL(fetch.mock.calls[0][0]);
	const span =
		Date.parse(searchParams.get('endDate')!) - Date.parse(searchParams.get('startDate')!);
	expect(span / 86_400_000).toBe(6);
});

it.each([
	['is down', () => fetch.mockRejectedValue(new Error())],
	['refuses', () => fetch.mockResolvedValue(new Response('{}', { status: 403 }))],
	['has no data', () => fetch.mockResolvedValue(Response.json({ searches: null }))]
])('is empty when Algolia %s', async (_, arrange) => {
	arrange();
	expect(await getTrendingBirds()).toEqual([]);
});
