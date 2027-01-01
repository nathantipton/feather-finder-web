import type { MapView } from './components/maps/PlacesMap.svelte';
import type { Coordinates } from './utilities/area.js';

export const LOCAL_ZOOM = 9;
/** Somewhere to start when there is no location: the middle of the US. */
export const DEFAULT_VIEW: MapView = { lat: 39.83, lng: -98.58, zoom: 8 };

export async function fetchPlaces<Raw>(
	endpoint: string,
	{ lat, lng }: Coordinates,
	params: Record<string, string>,
	signal?: AbortSignal
): Promise<Raw[]> {
	// Two decimals is about a kilometre: all eBird uses, kinder to privacy, and easier to cache.
	const query = new URLSearchParams({ ...params, lat: lat.toFixed(2), lng: lng.toFixed(2) });
	const response = await fetch(`${endpoint}?${query}`, { signal });
	if (!response.ok) throw new Error(`${endpoint} responded ${response.status}`);
	return (await response.json()) as Raw[];
}
