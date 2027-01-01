import { getSpeciesName } from '#lib/utilities/life-list.js';

interface Bird {
	speciesCode: string;
	sciName: string;
}

const STORAGE_KEY = 'life-list';

function read(): Map<string, string> {
	try {
		const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as [string, string][];
		return new Map(stored);
	} catch {
		// Storage can be blocked, and its content can be damaged.
		return new Map();
	}
}

/** The species that the visitor has seen. They are only kept in this browser. */
class LifeList {
	/** Scientific name by species code. */
	#species = $state.raw<ReadonlyMap<string, string>>(new Map());
	#names = $derived(new Set(this.#species.values()));
	/** False on the server and until the page has started. */
	loaded = $state(false);
	/** Whether the last change will still be there after a reload. */
	saved = $state(true);
	/** Whether the sightings map only has birds that are new for the visitor. */
	onlyNew = $state(false);

	/** Scientific name by species code. */
	get species() {
		return this.#species;
	}

	get size() {
		return this.#species.size;
	}

	/** Reads the list, and follows changes made in other tabs. Returns a function to stop. */
	load() {
		this.#species = read();
		this.loaded = true;
		const handleStorage = ({ key }: StorageEvent) => {
			if (key === STORAGE_KEY || key === null) this.#species = read();
		};
		window.addEventListener('storage', handleStorage);
		return () => window.removeEventListener('storage', handleStorage);
	}

	/** Also true for a subspecies, which has its own code, when the species has been seen. */
	has({ speciesCode, sciName }: Bird) {
		return this.#species.has(speciesCode) || this.#names.has(getSpeciesName(sciName) ?? '');
	}

	/** Whether seeing this would add a species to the list. Hybrids and "duck sp." never do. */
	isNew(bird: Bird) {
		return getSpeciesName(bird.sciName) !== null && !this.has(bird);
	}

	/** Adds species to the ones that are already there, and returns how many were new. */
	add(species: Iterable<[code: string, sciName: string]>) {
		const before = this.size;
		this.#save(new Map([...this.#species, ...species]));
		return this.size - before;
	}

	remove({ speciesCode, sciName }: Bird) {
		const name = getSpeciesName(sciName);
		this.#save(
			new Map([...this.#species].filter(([code, seen]) => code !== speciesCode && seen !== name))
		);
	}

	clear() {
		this.#save(new Map());
		this.onlyNew = false;
	}

	#save(species: Map<string, string>) {
		this.#species = species;
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify([...species]));
			this.saved = true;
		} catch (cause) {
			console.error('Could not save the life list', cause);
			this.saved = false;
		}
	}
}

export const lifeList = new LifeList();
