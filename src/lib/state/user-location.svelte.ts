import type { Coordinates } from '#lib/utilities/area.js';

class UserLocation {
	coordinates = $state.raw<Coordinates | null>(null);
	#pending: Promise<Coordinates | null> | null = null;

	/** Asks the browser for a position. Resolves to null when it is refused or unavailable. */
	locate(): Promise<Coordinates | null> {
		if (this.coordinates) return Promise.resolve(this.coordinates);
		this.#pending ??= new Promise<Coordinates | null>((resolve) => {
			if (!('geolocation' in navigator)) return resolve(null);
			navigator.geolocation.getCurrentPosition(
				({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
				() => resolve(null),
				{ timeout: 10_000, maximumAge: 300_000 }
			);
		}).then((coordinates) => {
			this.coordinates = coordinates;
			this.#pending = null;
			return coordinates;
		});
		return this.#pending;
	}
}

export const userLocation = new UserLocation();
