import type { Hotspot, Observation } from '#lib/models/ebird.js';
import { describe, expect, it } from 'vitest';
import {
	filterGroups,
	groupByBird,
	groupByNewest,
	groupObservations,
	recencyTone,
	timeAgo,
	toHotspotPlaces
} from './places.js';

const observation = (overrides: Partial<Observation>): Observation => ({
	speciesCode: 'norcar',
	comName: 'Northern Cardinal',
	sciName: 'Cardinalis cardinalis',
	locId: 'L1',
	locName: 'Lake Johnson',
	obsDt: '2026-12-30 08:00',
	lat: 35.7,
	lng: -78.7,
	obsValid: true,
	obsReviewed: false,
	locationPrivate: false,
	subId: 'S1',
	...overrides
});

describe('groupObservations', () => {
	it('sorts places by their most recent sighting', () => {
		const places = groupByNewest([
			observation({ locId: 'L1', obsDt: '2026-12-28 08:00' }),
			observation({ locId: 'L2', obsDt: '2026-12-31 08:00' }),
			observation({ locId: 'L3', obsDt: '2026-12-30 08:00' }),
			observation({ locId: 'L1', obsDt: '2026-12-29 08:00' })
		]);
		expect(places.map((p) => p.id)).toEqual(['L2', 'L3', 'L1']);
		expect(places[2].latest).toBe('2026-12-29 08:00');
	});

	it('merges repeat reports of a species, counting each checklist once', () => {
		const [place] = groupObservations([
			observation({ subId: 'S1', obsDt: '2026-12-29 08:00', howMany: 1 }),
			observation({ subId: 'S2', obsDt: '2026-12-30 08:00', howMany: 4 }),
			observation({ subId: 'S2', obsDt: '2026-12-30 08:00', howMany: 4 }),
			observation({ subId: 'S3', speciesCode: 'snogoo', comName: 'Snow Goose' })
		]);
		expect(place.sightings).toHaveLength(2);
		const cardinal = place.sightings.find((s) => s.observation.speciesCode === 'norcar');
		expect(cardinal).toMatchObject({ reports: 2, observation: { howMany: 4 } });
		expect(place.searchText).toContain('snow goose');
	});

	it('keeps the order of the API unless asked otherwise', () => {
		const places = groupObservations([
			observation({ locId: 'L1', obsDt: '2026-12-01 08:00' }),
			observation({ locId: 'L2', obsDt: '2026-12-31 08:00' })
		]);
		expect(places.map((p) => p.id)).toEqual(['L1', 'L2']);
	});

	it('handles no observations', () => expect(groupObservations([])).toEqual([]));
});

describe('groupByBird', () => {
	const goose = { speciesCode: 'snogoo', comName: 'Snow Goose' };
	const places = groupByNewest([
		observation({ locId: 'L1', obsDt: '2026-12-28 08:00' }),
		observation({ locId: 'L2', locName: 'Yates Mill', obsDt: '2026-12-30 08:00' }),
		observation({ locId: 'L1', ...goose, obsDt: '2026-12-31 08:00' })
	]);
	const birds = groupByBird(places);
	const summary = (groups: typeof birds) => groups.map((g) => [g.name, g.places.map((p) => p.id)]);

	it('lists each bird once with its places, newest first', () => {
		expect(summary(birds)).toEqual([
			['Snow Goose', ['L1']],
			['Northern Cardinal', ['L2', 'L1']]
		]);
	});

	it('filters by bird, or else by place', () => {
		expect(summary(filterGroups(birds, 'cardinal'))).toEqual([['Northern Cardinal', ['L2', 'L1']]]);
		expect(summary(filterGroups(birds, 'yates'))).toEqual([['Northern Cardinal', ['L2']]]);
		expect(filterGroups(birds, 'owl')).toEqual([]);
	});
});

describe('dates', () => {
	const now = new Date(2026, 11, 31, 12, 0);

	it('describes times relative to now', () => {
		expect(timeAgo('2026-12-31 09:00', now)).toBe('3 hours ago');
		expect(timeAgo('2026-12-31 14:00', now)).toBe('just now');
	});

	it('does not invent a time for reports that only have a date', () => {
		expect(timeAgo('2026-12-31', now)).toBe('today');
		expect(timeAgo('2026-12-30', now)).toBe('yesterday');
		expect(timeAgo('2026-12-28', now)).toBe('3 days ago');
	});

	it('fades markers with age', () => {
		const tones = ['2026-12-31 09:00', '2026-12-30 09:00', '2026-12-29 09:00', '2026-12-01'].map(
			(date) => recencyTone(date, now)
		);
		expect(tones).toEqual(['recent', 2, 3, 4]);
	});
});

it('sorts hotspots by richness and tolerates missing totals', () => {
	const hotspot = { locName: 'Park', lat: 0, lng: 0, countryCode: 'US', subnational1Code: 'US-NC' };
	const places = toHotspotPlaces([
		{ ...hotspot, locId: 'L1' },
		{ ...hotspot, locId: 'L2', numSpeciesAllTime: 250 }
	] satisfies Hotspot[]);
	expect(places.map((p) => p.id)).toEqual(['L2', 'L1']);
});
