import { beforeEach, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ browser: true, dev: false }));
const logEvent = vi.hoisted(() => vi.fn());
const getAnalytics = vi.hoisted(() => vi.fn());
const insights = vi.hoisted(() => vi.fn());
vi.mock('$app/env', () => env);
vi.mock('firebase/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase/analytics', () => ({ getAnalytics, logEvent }));
vi.mock('search-insights', () => ({ default: insights }));

/** Loads the module anew, as it remembers what it has started. */
async function load(overrides: Partial<typeof env> = {}) {
	Object.assign(env, { browser: true, dev: false }, overrides);
	vi.resetModules();
	return import('./analytics.js');
}

beforeEach(() => void vi.clearAllMocks());

it.each([{ dev: true }, { browser: false }])('does nothing with %o', async (overrides) => {
	const { initAnalytics, trackSpeciesSelected } = await load(overrides);
	initAnalytics();
	trackSpeciesSelected('norcar', 1, 'q', 'Page');
	await new Promise((resolve) => setTimeout(resolve, 20));
	expect(getAnalytics).not.toHaveBeenCalled();
	expect(insights).not.toHaveBeenCalled();
});

it('records which result was picked', async () => {
	const { trackSpeciesSelected } = await load();
	trackSpeciesSelected('norcar', 3, 'q', 'Preview');
	await vi.waitFor(() => expect(insights).toHaveBeenCalledTimes(2));
	expect(insights).toHaveBeenCalledWith(
		'clickedObjectIDsAfterSearch',
		expect.objectContaining({ queryID: 'q', objectIDs: ['norcar'], positions: [3] })
	);
	expect(logEvent.mock.calls[0].slice(1)).toEqual(['species_selected', { speciesCode: 'norcar' }]);
});

it('counts a search as successful once a sighting of that bird is opened', async () => {
	const { trackSpeciesSelected, trackSightingOpened } = await load();
	const conversions = () =>
		insights.mock.calls.filter(([method]) => method === 'convertedObjectIDsAfterSearch');

	trackSightingOpened('norcar');
	trackSpeciesSelected('norcar', 3, 'q', 'Preview');
	trackSightingOpened('baleag');
	await vi.waitFor(() => expect(insights).toHaveBeenCalledTimes(2));
	expect(conversions()).toEqual([]);

	trackSightingOpened('norcar');
	trackSightingOpened('norcar');
	await vi.waitFor(() => expect(conversions()).toHaveLength(1));
	expect(conversions()[0][1]).toMatchObject({ queryID: 'q', objectIDs: ['norcar'] });
});

it('does not break the app when it is blocked', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	getAnalytics.mockImplementationOnce(() => {
		throw new Error('blocked');
	});
	const { initAnalytics } = await load();
	expect(initAnalytics).not.toThrow();
	await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
});
