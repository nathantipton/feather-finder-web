import { expect, it, vi } from 'vitest';
import { findBestMatches, searchSpecies } from './search.js';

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
				filters: 'regions:US AND hybrid:false',
				// Tests count as development.
				analytics: false
			})
		]
	});
});

it('counts the hits when Algolia leaves out the total', async () => {
	searchForHits.mockResolvedValue({ results: [{ hits: ['a', 'b'] }] });
	expect((await searchSpecies('jay')).nbHits).toBe(2);
});

it('finds the best match for several queries at once', async () => {
	searchForHits.mockResolvedValue({ results: [{ hits: ['a'] }, { hits: [] }] });
	expect(await findBestMatches(['jay', 'xyz'])).toEqual(['a', undefined]);
	expect(searchForHits).toHaveBeenLastCalledWith({
		requests: [
			expect.objectContaining({ query: 'jay', hitsPerPage: 1, analytics: false }),
			expect.objectContaining({ query: 'xyz', hitsPerPage: 1, analytics: false })
		]
	});
});
