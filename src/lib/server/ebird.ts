import { PRIVATE_EBIRD_API_KEY, PRIVATE_EBIRD_API_URL } from '$app/env/private';
import type {
	ChecklistSummary,
	Hotspot,
	HotspotInfo,
	Observation,
	SpeciesTaxonomy
} from '#lib/models/ebird.js';
import type { SpeciesCodes } from '#lib/utilities/life-list.js';
import { NEAREST_LIMIT, type AreaQuery } from '#lib/utilities/area.js';
import { error } from '@sveltejs/kit';

async function request<T>(
	path: string,
	params: Record<string, string | number> = {},
	timeout = 15_000
): Promise<T> {
	const url = new URL(PRIVATE_EBIRD_API_URL + path);
	for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));

	let response: Response;
	try {
		response = await fetch(url, {
			headers: { 'X-eBirdApiToken': PRIVATE_EBIRD_API_KEY },
			signal: AbortSignal.timeout(timeout)
		});
	} catch (cause) {
		console.error(`eBird request failed: ${path}`, cause);
		error(502, 'Could not reach eBird. Please try again.');
	}

	if (!response.ok) {
		// eBird answers unknown species and locations with a 4xx. Auth and rate limit
		// problems are ours, so they must not be reported as "not found".
		if ([400, 404, 410].includes(response.status)) error(404, 'eBird has no record of that.');
		console.error(`eBird responded ${response.status}: ${path}`);
		error(502, 'eBird is not responding properly. Please try again.');
	}

	return (await response.json()) as T;
}

function assertSpeciesCode(speciesCode: string) {
	if (!/^[a-z0-9]{2,12}$/i.test(speciesCode)) error(404, 'Species not found');
}

function assertLocationId(locId: string) {
	if (!/^L\d{1,12}$/.test(locId)) error(404, 'Hotspot not found');
}

/** Every recent report of locally rare species around a point. */
export function getNotableObservations({ lat, lng, back, dist }: AreaQuery) {
	return request<Observation[]>('/data/obs/geo/recent/notable', { lat, lng, back, dist });
}

/** The latest report of each species seen around a point. */
export function getRecentObservations({ lat, lng, back, dist }: AreaQuery) {
	return request<Observation[]>('/data/obs/geo/recent', { lat, lng, back, dist });
}

/** The nearest recent sightings of a species, however far away, and in no particular order. */
export function getNearestObservations(speciesCode: string, { lat, lng, back }: AreaQuery) {
	assertSpeciesCode(speciesCode);
	return request<Observation[]>(`/data/nearest/geo/recent/${speciesCode}`, {
		lat,
		lng,
		back,
		maxResults: NEAREST_LIMIT
	});
}

/** Recent sightings of a species in the whole US, one per place. Only the latest if there are many. */
export function getObservationsInUS(speciesCode: string) {
	assertSpeciesCode(speciesCode);
	return request<Observation[]>(`/data/obs/US/recent/${speciesCode}`, {
		back: 30,
		maxResults: 2000
	});
}

const DAY_MS = 86_400_000;
/** Writes dates like eBird does, and in the time zone in which it counts back. */
const ebirdDate = new Intl.DateTimeFormat('sv-SE', {
	timeZone: 'America/New_York',
	dateStyle: 'short',
	timeStyle: 'short'
});

/**
 * Hotspots around a point that were visited in the last `back` days. eBird can filter these too,
 * but that takes it up to 13 seconds for a large city, and a tenth of a second without the filter.
 */
export async function getNearbyHotspots({ lat, lng, back, dist }: AreaQuery) {
	const hotspots = await request<Hotspot[]>('/ref/hotspot/geo', { lat, lng, dist, fmt: 'json' });
	const since = ebirdDate.format(Date.now() - back * DAY_MS);
	return hotspots.filter(({ latestObsDt }) => latestObsDt !== undefined && latestObsDt >= since);
}

export function getHotspotInfo(locId: string) {
	assertLocationId(locId);
	return request<HotspotInfo>(`/ref/hotspot/info/${locId}`);
}

export function getHotspotObservations(locId: string, back = 30) {
	assertLocationId(locId);
	return request<Observation[]>(`/data/obs/${locId}/recent`, { back });
}

export function getHotspotChecklists(locId: string, maxResults = 10) {
	assertLocationId(locId);
	return request<ChecklistSummary[]>(`/product/lists/${locId}`, { maxResults });
}

/** Codes of every species ever reported in a region or at a hotspot. */
export function getSpeciesList(regionOrLocId: string) {
	return request<string[]>(`/product/spplist/${encodeURIComponent(regionOrLocId)}`);
}

/** The states of the US, including Washington, D.C. */
export function getStates() {
	return request<{ code: string; name: string }[]>('/ref/region/list/subnational1/US.json');
}

/** The species code for every scientific name that eBird uses. */
export async function getSpeciesCodes(): Promise<SpeciesCodes> {
	const taxa = await request<SpeciesTaxonomy[]>('/ref/taxonomy/ebird', {
		fmt: 'json',
		locale: 'en'
	});
	return Object.fromEntries(
		taxa.map(({ sciName, speciesCode, category, reportAs }) => [
			sciName,
			category === 'species' ? speciesCode : (reportAs ?? null)
		])
	);
}

export async function getSpeciesTaxonomy(speciesCode: string) {
	assertSpeciesCode(speciesCode);
	const [species] = await request<SpeciesTaxonomy[]>('/ref/taxonomy/ebird', {
		fmt: 'json',
		locale: 'en',
		species: speciesCode
	});
	return species ?? error(404, 'Species not found');
}
