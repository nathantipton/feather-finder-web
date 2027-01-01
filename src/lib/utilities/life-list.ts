import type { Place } from './places.js';

/** Species code by scientific name. Null for what is not a species, such as "duck sp.". */
export type SpeciesCodes = Record<string, string | null>;

/** One line of a checklist of the visitor. */
export interface PastSighting {
	/** The species, also when a subspecies was reported. */
	speciesCode: string;
	/** The names as reported. */
	sciName: string;
	comName: string;
	subId: string;
	/** `YYYY-MM-DD` */
	date: string;
	/** Missing when only presence ("X") was recorded. */
	count?: number;
	locId: string;
	locName: string;
	lat: number;
	lng: number;
}

export interface VisitedPlace extends Place {
	/** Most recent first. */
	visits: PastSighting[];
}

export interface LifeListMatch {
	/** Scientific name by species code. */
	species: Map<string, string>;
	/** Common name by species code, as far as the file says so. */
	comNames: Map<string, string>;
	/** When and where they were seen, as far as the file says so. */
	sightings: PastSighting[];
	/** Entries that don't say which species it was, such as "duck sp." and hybrids. */
	skipped: string[];
	/** Entries that eBird's current list of birds doesn't have. */
	unmatched: string[];
}

export class LifeListError extends Error {}

/**
 * The species that a scientific name belongs to: "Junco hyemalis" for "Junco hyemalis oreganus".
 * Null when it could be several, as for hybrids ("Anas platyrhynchos x rubripes").
 */
export function getSpeciesName(sciName: string): string | null {
	const [genus, species = '', next] = sciName.split(' ');
	if (genus.includes('/') || !/^[a-z-]+$/.test(species) || next === 'x') return null;
	return `${genus} ${species}`;
}

/** What the species is called: "Dark-eyed Junco" for "Dark-eyed Junco (Oregon)". */
export const getCommonName = (comName: string) => comName.replace(/ \(.*\)$/, '');

/** Rows of a CSV file. Quoted fields can contain commas, line breaks and doubled quotes. */
export function parseCsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	for (const [, quoted, plain, end] of text
		.replace(/^\ufeff/, '')
		.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
		row.push(quoted?.replaceAll('""', '"') ?? plain);
		if (end === ',') continue;
		if (row.length > 1 || row[0]) rows.push(row);
		row = [];
	}
	return rows;
}

/** Finds the species in an export from eBird, which has a row for every sighting. */
export function matchLifeList(csv: string, codes: SpeciesCodes): LifeListMatch {
	const [header = [], ...rows] = parseCsv(csv);
	if (!header.includes('Scientific Name')) {
		throw new LifeListError("This doesn't look like a file from eBird.");
	}

	const byName = new Map(Object.entries(codes));
	const species = new Map<string, string>();
	const comNames = new Map<string, string>();
	const sightings: PastSighting[] = [];
	const skipped = new Set<string>();
	const unmatched = new Set<string>();
	for (const row of rows) {
		const get = (column: string) => row[header.indexOf(column)] ?? '';
		const sciName = get('Scientific Name');
		if (!sciName) continue;
		const code = byName.get(sciName);
		const label = get('Common Name') || sciName;
		if (!code) {
			(code === null ? skipped : unmatched).add(label);
			continue;
		}
		species.set(code, getSpeciesName(sciName) ?? sciName);
		if (get('Common Name')) comNames.set(code, getCommonName(label));

		const [subId, date, locId] = [get('Submission ID'), get('Date'), get('Location ID')];
		const [lat, lng] = [parseFloat(get('Latitude')), parseFloat(get('Longitude'))];
		if (!subId || !locId || !/^\d{4}-\d\d-\d\d$/.test(date) || isNaN(lat) || isNaN(lng)) continue;
		const count = /^\d+$/.test(get('Count')) ? Number(get('Count')) : undefined;
		const locName = get('Location');
		sightings.push({
			...{ speciesCode: code, sciName, comName: label, subId, date, count },
			...{ locId, locName, lat, lng }
		});
	}
	return { species, comNames, sightings, skipped: [...skipped], unmatched: [...unmatched] };
}

/**
 * A file with the columns that eBird uses, so it can be imported the same way. Species without
 * sightings get a row with only their name, and sightings of other species are left out.
 */
export function toCsv(
	species: ReadonlyMap<string, string>,
	sightings: PastSighting[],
	comNames: ReadonlyMap<string, string>
): string {
	const listed = sightings.filter(({ speciesCode }) => species.has(speciesCode));
	const withSightings = new Set(listed.map(({ speciesCode }) => speciesCode));
	const rows = [
		[
			...['Submission ID', 'Common Name', 'Scientific Name', 'Count', 'Location ID', 'Location'],
			...['Latitude', 'Longitude', 'Date']
		],
		...listed.map((s) => [
			...[s.subId, s.comName, s.sciName, s.count ?? 'X', s.locId, s.locName],
			...[s.lat, s.lng, s.date]
		]),
		...[...species]
			.filter(([code]) => !withSightings.has(code))
			.map(([code, sciName]) => ['', comNames.get(code) ?? '', sciName, '', '', '', '', '', ''])
	];
	const quote = (value: string | number) =>
		/[",\r\n]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value);
	return rows.map((row) => row.map(quote).join(',')).join('\n') + '\n';
}

/** The places where a bird was seen, most recently visited first. */
export function groupVisits(sightings: PastSighting[]): VisitedPlace[] {
	const newestFirst = sightings.toSorted((a, b) => b.date.localeCompare(a.date));
	return [...Map.groupBy(newestFirst, ({ locId }) => locId).values()].map((visits) => {
		const { locId, locName, lat, lng } = visits[0];
		const searchText = locName.toLowerCase();
		return { id: locId, name: locName, lat, lng, tone: 1, searchText, visits };
	});
}
