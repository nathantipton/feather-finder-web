import { beforeEach, expect, it, vi } from 'vitest';
import { actions, load } from './+page.server.js';

const env = vi.hoisted(() => ({ dev: false }));
const algolia = vi.hoisted(() => ({
	addRegionToSpeciesRecords: vi.fn(),
	flagSpeciesAsHybrid: vi.fn(),
	updateSearchRanking: vi.fn()
}));
vi.mock('$app/env', () => env);
vi.mock('#lib/server/algolia-admin.js', () => algolia);
vi.mock('#lib/server/ebird.js', () => ({
	getSpeciesList: () => Promise.resolve(['norcar']),
	getStates: () => Promise.resolve([{ code: 'US-NC' }, { code: 'US-VA' }])
}));

const event = {} as never;

beforeEach(() => {
	env.dev = false;
	vi.clearAllMocks();
});

it('does not exist in production', () => {
	expect(() => load(event)).toThrow(expect.objectContaining({ status: 404 }));
});

it.each(Object.keys(actions))('refuses the %s action in production', async (name) => {
	await expect(async () => actions[name](event)).rejects.toMatchObject({ status: 404 });
	expect(algolia.addRegionToSpeciesRecords).not.toHaveBeenCalled();
	expect(algolia.flagSpeciesAsHybrid).not.toHaveBeenCalled();
	expect(algolia.updateSearchRanking).not.toHaveBeenCalled();
});

it('updates the search index during development', async () => {
	env.dev = true;
	await actions.sync_region(event);
	await actions.flag_hybrid(event);
	await actions.update_ranking(event);
	expect(algolia.updateSearchRanking).toHaveBeenCalledWith([['norcar'], ['norcar']]);
	expect(algolia.addRegionToSpeciesRecords).toHaveBeenCalledWith('US-NC', ['norcar']);
	expect(algolia.flagSpeciesAsHybrid).toHaveBeenCalledOnce();
});
