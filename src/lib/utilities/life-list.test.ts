import { describe, expect, it } from 'vitest';
import { createPastSighting } from '../../../tests/support/fixtures.ts';
import {
	LifeListError,
	getSpeciesName,
	groupVisits,
	matchLifeList,
	parseCsv,
	toCsv
} from './life-list.js';

it.each([
	['Junco hyemalis', 'Junco hyemalis'],
	['Setophaga coronata auduboni', 'Setophaga coronata'],
	['Columba livia (Feral Pigeon)', 'Columba livia'],
	// Between subspecies, so still one species.
	['Colaptes auratus luteus x cafer', 'Colaptes auratus'],
	['Larus glaucoides kumlieni/glaucoides', 'Larus glaucoides'],
	['Anas platyrhynchos x rubripes', null],
	['Anser sp. (Domestic type) x Branta canadensis', null],
	['Dryobates pubescens/villosus', null],
	['Tyrannus/Myiarchus sp.', null],
	['Anatidae (duck sp.)', null],
	['Macropygia [undescribed form]', null],
	['Trochilidae', null]
])('takes "%s" for %s', (name, species) => {
	expect(getSpeciesName(name)).toBe(species);
});

describe('parseCsv', () => {
	it('understands quotes, commas and line breaks within fields', () => {
		expect(parseCsv('a,"b, c","say ""hi""\nthere"\r\n1,,3\n')).toEqual([
			['a', 'b, c', 'say "hi"\nthere'],
			['1', '', '3']
		]);
	});

	it.each(['a,b\n1,2', 'a,b\n1,2\n', '\ufeffa,b\r\n1,2\r\n\r\n'])('reads %j', (text) => {
		expect(parseCsv(text)).toEqual([
			['a', 'b'],
			['1', '2']
		]);
	});

	it('keeps an empty last field', () => {
		expect(parseCsv('a,\n1,')).toEqual([
			['a', ''],
			['1', '']
		]);
	});
});

describe('matchLifeList', () => {
	const codes = {
		'Setophaga coronata': 'yerwar',
		'Setophaga coronata auduboni': 'yerwar',
		'Anatidae (duck sp.)': null
	};
	const toCsv = (...names: string[]) =>
		['Submission ID,Common Name,Scientific Name', ...names.map((n) => `S1,The ${n},${n}`)].join(
			'\n'
		);

	it('counts every species once, subspecies included', () => {
		const names = ['Setophaga coronata auduboni', 'Setophaga coronata', 'Setophaga coronata'];
		const { species, comNames } = matchLifeList(toCsv(...names), codes);
		expect([...species]).toEqual([['yerwar', 'Setophaga coronata']]);
		expect([...comNames]).toEqual([['yerwar', 'The Setophaga coronata']]);
	});

	it('says what was left out', () => {
		const csv = toCsv('Anatidae (duck sp.)', 'Oldname birdus', 'Oldname birdus', 'constructor');
		expect(matchLifeList(csv, codes)).toEqual({
			species: new Map(),
			comNames: new Map(),
			sightings: [],
			skipped: ['The Anatidae (duck sp.)'],
			unmatched: ['The Oldname birdus', 'The constructor']
		});
	});

	it('keeps when and where birds were seen', () => {
		const csv = `Submission ID,Common Name,Scientific Name,Count,Location ID,Location,Latitude,Longitude,Date,Checklist Comments
S1,Yellow-rumped Warbler (Audubon's),Setophaga coronata auduboni,X,L1,"Lake, North",35.5,-78.5,2024-05-01,private
S2,Yellow-rumped Warbler,Setophaga coronata,3,L1,"Lake, North",35.5,-78.5,2025-05-01,
S3,Yellow-rumped Warbler,Setophaga coronata,1,L2,Park,,,2023-05-01,
S4,duck sp.,Anatidae (duck sp.),1,L2,Park,35,-78,2023-05-01,`;
		const { sightings, comNames } = matchLifeList(csv, codes);
		expect(comNames.get('yerwar')).toBe('Yellow-rumped Warbler');
		const lake = {
			speciesCode: 'yerwar',
			locId: 'L1',
			locName: 'Lake, North',
			lat: 35.5,
			lng: -78.5
		};
		expect(sightings).toEqual([
			{
				...lake,
				...{ subId: 'S1', date: '2024-05-01', count: undefined },
				sciName: 'Setophaga coronata auduboni',
				comName: "Yellow-rumped Warbler (Audubon's)"
			},
			{
				...lake,
				...{ subId: 'S2', date: '2025-05-01', count: 3 },
				sciName: 'Setophaga coronata',
				comName: 'Yellow-rumped Warbler'
			}
		]);

		const [place, ...others] = groupVisits(sightings);
		expect(others).toEqual([]);
		expect(place.name).toBe('Lake, North');
		expect(place.visits.map(({ subId }) => subId)).toEqual(['S2', 'S1']);
	});

	it.each(['', 'Name,Age\nJo,40'])('refuses another file: %j', (csv) => {
		expect(() => matchLifeList(csv, codes)).toThrow(LifeListError);
	});
});

describe('toCsv', () => {
	const goose = createPastSighting({ locName: 'Lake "Big", North', count: undefined });
	const names = { 'Anser caerulescens': 'snogoo', 'Junco hyemalis': 'daejun' };

	it('can be imported again without losing anything', () => {
		// A junco that was only marked as seen.
		const species = new Map([
			['snogoo', 'Anser caerulescens'],
			['daejun', 'Junco hyemalis']
		]);
		const comNames = new Map([
			['snogoo', 'Snow Goose'],
			['daejun', 'Dark-eyed Junco']
		]);
		const match = matchLifeList(toCsv(species, [goose], comNames), names);
		expect(match).toEqual({ species, comNames, sightings: [goose], skipped: [], unmatched: [] });
	});

	it('does not bring back a bird that was taken off the list', () => {
		const species = new Map([['daejun', 'Junco hyemalis']]);
		const match = matchLifeList(toCsv(species, [goose], new Map()), names);
		expect(match).toMatchObject({ species, sightings: [] });
	});
});
