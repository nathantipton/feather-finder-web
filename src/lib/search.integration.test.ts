import { expect, it, vi } from 'vitest';
import { searchSpecies } from './search.js';

const searchForHits = vi.hoisted(() => vi.fn());
vi.mock('algoliasearch/lite', () => ({ liteClient: () => ({ searchForHits }) }));

it('searches US species without hybrids', async () => {
	searchForHits.mockResolvedValue({ results: [{ hits: ['a'], nbHits: 40, queryID: 'q' }] });
	expect(await searchSpecies('jay', 8)).toEqual({ hits: ['a'], nbHits: 40, queryID: 'q' });
	expect(searchForHits).toHaveBeenCalledWith({
		requests: [
			expect.objectContaining({
				indexName: 'species',
				query: 'jay',
				hitsPerPage: 8,
				filters: 'regions:US AND hybrid:false'
			})
		]
	});
});

it('counts the hits when Algolia leaves out the total', async () => {
	searchForHits.mockResolvedValue({ results: [{ hits: ['a', 'b'] }] });
	expect((await searchSpecies('jay')).nbHits).toBe(2);
});
