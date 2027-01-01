import type { PastSighting } from '#lib/utilities/life-list.js';

/*
 * Every sighting of the visitor. They are only kept in this browser, and in a database, as years
 * of birding don't fit in `localStorage`.
 */
const DATABASE = 'feather-finder';
const STORE = 'past-sightings';
const BY_SPECIES = 'speciesCode';

function open() {
	return new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DATABASE, 1);
		request.onupgradeneeded = () => {
			// A checklist can have several subspecies of a bird.
			const keyPath = ['speciesCode', 'subId', 'sciName'];
			request.result.createObjectStore(STORE, { keyPath }).createIndex(BY_SPECIES, 'speciesCode');
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error!);
	});
}

/** Resolves once everything that `action` asked for is done. */
async function transact<T = undefined>(
	mode: IDBTransactionMode,
	action: (store: IDBObjectStore) => IDBRequest<T> | void
) {
	const database = await open();
	try {
		return await new Promise<T | undefined>((resolve, reject) => {
			const transaction = database.transaction(STORE, mode);
			const request = action(transaction.objectStore(STORE));
			transaction.oncomplete = () => resolve(request?.result);
			transaction.onabort = () => reject(transaction.error!);
		});
	} finally {
		database.close();
	}
}

/** Adds sightings, and updates the ones that are already there. */
export async function savePastSightings(sightings: PastSighting[]) {
	await transact('readwrite', (store) => {
		for (const sighting of sightings) store.put(sighting);
	});
}

/** The sightings of one species, or all of them. */
export async function loadPastSightings(speciesCode?: string) {
	const found = await transact<PastSighting[]>('readonly', (store) =>
		store.index(BY_SPECIES).getAll(speciesCode)
	);
	return found ?? [];
}

export async function clearPastSightings() {
	await transact('readwrite', (store) => void store.clear());
}
