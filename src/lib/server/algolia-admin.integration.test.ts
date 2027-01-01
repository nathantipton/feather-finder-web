import { expect, it, vi } from 'vitest';
import {
	addRegionToSpeciesRecords,
	flagSpeciesAsHybrid,
	updateSearchRanking
} from './algolia-admin.js';

const client = vi.hoisted(() => ({
	partialUpdateObjects: vi.fn(),
	browseObjects: vi.fn(),
	setSettings: vi.fn()
}));
vi.mock('algoliasearch', () => ({ algoliasearch: () => client }));

it('adds a region without creating species that are missing', async () => {
	await addRegionToSpeciesRecords('US-NC', ['norcar']);
	expect(client.partialUpdateObjects).toHaveBeenCalledWith({
		indexName: 'species',
		createIfNotExists: false,
		objects: [{ objectID: 'norcar', regions: { _operation: 'AddUnique', value: 'US-NC' } }]
	});
});

it('flags hybrids on every page of the index', async () => {
	client.browseObjects.mockImplementation(
		({ aggregator }: { aggregator: (page: { hits: object[] }) => void }) => {
			aggregator({ hits: [{ objectID: 'a', comName: 'Mallard x Gadwall (hybrid)' }] });
			aggregator({ hits: [{ objectID: 'b', comName: 'Mallard' }, { objectID: 'c' }] });
		}
	);
	await flagSpeciesAsHybrid();
	expect(client.partialUpdateObjects).toHaveBeenLastCalledWith(
		expect.objectContaining({
			objects: [
				{ objectID: 'a', hybrid: true },
				{ objectID: 'b', hybrid: false },
				{ objectID: 'c', hybrid: false }
			]
		})
	);
});

it('ranks species by the number of states that have them', async () => {
	await updateSearchRanking([['norcar', 'blujay'], ['blujay'], []]);
	expect(client.partialUpdateObjects).toHaveBeenLastCalledWith(
		expect.objectContaining({
			createIfNotExists: false,
			objects: [
				{ objectID: 'norcar', states: 1 },
				{ objectID: 'blujay', states: 2 }
			]
		})
	);
	const [{ indexSettings }] = client.setSettings.mock.lastCall as [{ indexSettings: object }];
	expect(indexSettings).toMatchObject({ customRanking: ['desc(states)', 'asc(taxonOrder)'] });
});
