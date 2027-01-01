import { getSpeciesName } from '#lib/utilities/life-list.js';

interface Bird {
	speciesCode: string;
	sciName: string;
}

const STORAGE_KEY = 'life-list';

/** Lists that were saved before common names were kept don't have them. */
type StoredBird = [code: string, sciName: string, comName?: string];

function read(): StoredBird[] {
	try {
		const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as StoredBird[];
		return stored.map(([code, sciName, comName]) => [code, sciName, comName]);
	} catch {
		// Storage can be blocked, and its content can be damaged.
		return [];
	}
}

/** The species that the visitor has seen. They are only kept in this browser. */
class LifeList {
	/** Scientific name by species code. */
	#species = $state.raw<ReadonlyMap<string, string>>(new Map());
	#comNames = $state.raw<ReadonlyMap<string, string>>(new Map());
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

	/** Common name by species code, for the birds where it is known. */
	get comNames() {
		return this.#comNames;
	}

	get size() {
		return this.#species.size;
	}

	/** Reads the list, and follows changes made in other tabs. Returns a function to stop. */
	load() {
		this.#show(read());
		this.loaded = true;
		const handleStorage = ({ key }: StorageEvent) => {
			if (key === STORAGE_KEY || key === null) this.#show(read());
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
	add(
		species: Iterable<[code: string, sciName: string]>,
		comNames: Iterable<[code: string, comName: string]> = []
	) {
		const before = this.size;
		this.#comNames = new Map([...this.#comNames, ...comNames]);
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

	#show(birds: StoredBird[]) {
		this.#species = new Map(birds.map(([code, sciName]) => [code, sciName]));
		this.#comNames = new Map(
			birds.flatMap(([code, , comName]) => (comName ? [[code, comName] as const] : []))
		);
	}

	#save(species: Map<string, string>) {
		const birds = [...species].map(([code, sciName]): StoredBird => {
			const comName = this.#comNames.get(code);
			return comName ? [code, sciName, comName] : [code, sciName];
		});
		this.#show(birds);
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(birds));
			this.saved = true;
		} catch (cause) {
			console.error('Could not save the life list', cause);
			this.saved = false;
		}
	}
}

export const lifeList = new LifeList();
