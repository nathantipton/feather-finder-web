import type { Hotspot, Observation } from '../../src/lib/models/ebird.ts';
import type { PastSighting } from '../../src/lib/utilities/life-list.ts';

export const RALEIGH = { lat: 35.78, lng: -78.64 };

/** A date the way eBird writes it, in local time. */
export function hoursAgo(hours: number) {
	const date = new Date(Date.now() - hours * 3_600_000);
	const pad = (value: number) => String(value).padStart(2, '0');
	const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
	return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createObservation(overrides: Partial<Observation> = {}): Observation {
	return {
		speciesCode: 'norcar',
		comName: 'Northern Cardinal',
		sciName: 'Cardinalis cardinalis',
		locId: 'L1',
		locName: 'Lake Johnson',
		obsDt: '2026-12-30 08:00',
		howMany: 2,
		lat: 35.76,
		lng: -78.71,
		obsValid: true,
		obsReviewed: false,
		locationPrivate: false,
		subId: 'S1',
		...overrides
	};
}

export function createPastSighting(overrides: Partial<PastSighting> = {}): PastSighting {
	return {
		speciesCode: 'snogoo',
		sciName: 'Anser caerulescens',
		comName: 'Snow Goose',
		subId: 'S1',
		date: '2024-01-05',
		count: 2,
		locId: 'L1',
		locName: 'Lake Johnson',
		lat: 35.76,
		lng: -78.71,
		...overrides
	};
}

export function createHotspot(overrides: Partial<Hotspot> = {}): Hotspot {
	return {
		locId: 'L1',
		locName: 'Lake Johnson',
		countryCode: 'US',
		subnational1Code: 'US-NC',
		lat: 35.76,
		lng: -78.71,
		latestObsDt: hoursAgo(5),
		numSpeciesAllTime: 210,
		...overrides
	};
}

const goose = { speciesCode: 'snogoo', comName: 'Snow Goose', sciName: 'Anser caerulescens' };
const eagle = {
	speciesCode: 'baleag',
	comName: 'Bald Eagle',
	sciName: 'Haliaeetus leucocephalus'
};
const crabtree = { locId: 'L2', locName: 'Lake Crabtree', lat: 35.84, lng: -78.79 };

/** A goose at two places, and an eagle at one of them. */
export const createSightings = () => [
	createObservation({ ...goose, obsDt: hoursAgo(30), subId: 'S1' }),
	createObservation({ ...goose, ...crabtree, obsDt: hoursAgo(3), subId: 'S2' }),
	createObservation({
		...eagle,
		...crabtree,
		obsDt: hoursAgo(50),
		subId: 'S3',
		howMany: undefined
	})
];
