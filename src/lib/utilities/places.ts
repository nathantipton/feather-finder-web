import type { Hotspot, HotspotInfo, Observation } from '#lib/models/ebird.js';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime.js';

dayjs.extend(relativeTime);

/** Which `--marker-*` color of the theme to use, from 1, the most prominent, to 4. */
export type MarkerTone = 'recent' | 1 | 2 | 3 | 4;

/** Something that can be drawn on the map and listed next to it. */
export interface Place {
	id: string;
	name: string;
	lat: number;
	lng: number;
	tone: MarkerTone;
	/** Lowercase text that the filter box matches against. */
	searchText: string;
}

export interface Sighting {
	observation: Observation;
	/** How many reports of this species were made here. */
	reports: number;
}

export interface SightingPlace extends Place {
	latest: string;
	/** One entry per species, most recent first. */
	sightings: Sighting[];
}

/** Places that are listed together, such as everywhere a bird was seen. */
export interface PlaceGroup<T extends Place> {
	id: string;
	name: string;
	places: T[];
}

export interface HotspotPlace extends Place {
	hotspot: Hotspot;
}

export interface LegendEntry {
	tone: MarkerTone;
	label: string;
}

/** How far back the birds of a hotspot go. */
export const HOTSPOT_BACK_DAYS = 30;

const OLDER_TONE = 4;
const RECENCY: (LegendEntry & { days: number })[] = [
	{ days: 1, tone: 'recent', label: 'Last 24 hours' },
	{ days: 2, tone: 2, label: '2 days' },
	{ days: 3, tone: 3, label: '3 days' }
];

export const SIGHTING_LEGEND: LegendEntry[] = [
	...RECENCY.map(({ tone, label }) => ({ tone, label })),
	{ tone: OLDER_TONE, label: 'Older' }
];

const RICHNESS: (LegendEntry & { min: number })[] = [
	{ min: 200, tone: 1, label: '200+ species' },
	{ min: 100, tone: 2, label: '100+' },
	{ min: 0, tone: 3, label: 'Fewer' }
];

export const HOTSPOT_LEGEND: LegendEntry[] = RICHNESS.map(({ tone, label }) => ({ tone, label }));

export function recencyTone(obsDt: string, now: Date = new Date()): MarkerTone {
	const days = dayjs(now).diff(dayjs(obsDt), 'day', true);
	return RECENCY.find((step) => days < step.days)?.tone ?? OLDER_TONE;
}

/** "3 hours ago", falling back to whole days when the report has no time. */
export function timeAgo(obsDt: string, now: Date = new Date()) {
	const observed = dayjs(obsDt);
	if (!obsDt.includes(':')) {
		const days = dayjs(now).startOf('day').diff(observed.startOf('day'), 'day');
		if (days <= 0) return 'today';
		return days === 1 ? 'yesterday' : `${days} days ago`;
	}
	// Times are local to the sighting, so one from further east can look like the future.
	return observed.isAfter(now) ? 'just now' : observed.from(now);
}

/** eBird dates are `YYYY-MM-DD HH:mm`, so they sort correctly as text. */
const newestFirst = (a: string, b: string) => b.localeCompare(a);

/**
 * Collapses reports into one place per location and one sighting per species there.
 * Places keep the order in which they were first reported.
 */
export function groupObservations(observations: Observation[]): SightingPlace[] {
	const byLocation = Map.groupBy(observations, (o) => o.locId);

	return [...byLocation.values()].map((reports) => {
		const sightings = [...Map.groupBy(reports, (o) => o.speciesCode).values()]
			.map((sameSpecies) => ({
				observation: sameSpecies.toSorted((a, b) => newestFirst(a.obsDt, b.obsDt))[0],
				reports: new Set(sameSpecies.map((o) => o.subId)).size
			}))
			.sort((a, b) => newestFirst(a.observation.obsDt, b.observation.obsDt));
		const { locId, locName, lat, lng, obsDt } = sightings[0].observation;

		return {
			id: locId,
			name: locName,
			lat,
			lng,
			latest: obsDt,
			tone: recencyTone(obsDt),
			searchText: [locName, ...sightings.map((s) => s.observation.comName)]
				.join('\n')
				.toLowerCase(),
			sightings
		};
	});
}

export function groupByNewest(observations: Observation[]): SightingPlace[] {
	return groupObservations(observations).sort((a, b) => newestFirst(a.latest, b.latest));
}

/** One group per species with the places it was seen, both most recent first. */
export function groupByBird(places: SightingPlace[]): PlaceGroup<SightingPlace>[] {
	const entries = places
		.flatMap((place) => place.sightings.map(({ observation }) => ({ place, observation })))
		.sort((a, b) => newestFirst(a.observation.obsDt, b.observation.obsDt));

	return [...Map.groupBy(entries, (e) => e.observation.speciesCode).values()].map((seen) => ({
		id: seen[0].observation.speciesCode,
		name: seen[0].observation.comName,
		// Colored by when this bird was there, not by the latest bird of any kind.
		places: seen.map(({ place, observation }) => ({
			...place,
			tone: recencyTone(observation.obsDt)
		}))
	}));
}

/** Keeps groups that match by name, and otherwise only their places that do. */
export function filterGroups<T extends Place>(groups: PlaceGroup<T>[], term: string) {
	return groups.flatMap((group) => {
		if (group.name.toLowerCase().includes(term)) return [group];
		const places = group.places.filter((place) => place.name.toLowerCase().includes(term));
		return places.length ? [{ ...group, places }] : [];
	});
}

/** "Wake, North Carolina, United States" */
export function getRegionName(hotspot: HotspotInfo) {
	return [hotspot.subnational2Name, hotspot.subnational1Name, hotspot.countryName]
		.filter(Boolean)
		.join(', ');
}

/** Richest hotspots first. */
export function toHotspotPlaces(hotspots: Hotspot[]): HotspotPlace[] {
	return hotspots
		.map((hotspot) => ({
			id: hotspot.locId,
			name: hotspot.locName,
			lat: hotspot.lat,
			lng: hotspot.lng,
			tone: RICHNESS.find((step) => (hotspot.numSpeciesAllTime ?? 0) >= step.min)!.tone,
			searchText: hotspot.locName.toLowerCase(),
			hotspot
		}))
		.sort((a, b) => (b.hotspot.numSpeciesAllTime ?? 0) - (a.hotspot.numSpeciesAllTime ?? 0));
}
