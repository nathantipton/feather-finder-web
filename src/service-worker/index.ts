import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { self } from '$app/service-worker';

/*
 * Keeps the life list working without a signal. Sightings are never kept, as old ones would look
 * like new ones. Every version of the app has its own cache, so its page always fits its files.
 */
const PREFIX = 'app-';
const CACHE = PREFIX + version;
/** The only page that needs nothing from the server. */
const OFFLINE_PAGE = '/life-list';
/** How long to wait on a weak signal before showing the page that was kept. */
const PATIENCE = 3000;

const toPathname = ({ path }: { path: string }) => new URL(path, self.location.origin).pathname;
const builtFiles = immutable.map(toPathname);
const logos = assets.map(toPathname).filter((path) => path.startsWith('/logo_full_'));
const keptFiles = new Set([...builtFiles, ...logos]);

async function install() {
	const cache = await caches.open(CACHE);
	await Promise.all([
		// These have a hash in their name, so the ones of an earlier version can be used again.
		...builtFiles.map(async (path) => {
			const earlier = await caches.match(path, { ignoreVary: true });
			await (earlier ? cache.put(path, earlier) : cache.add(path));
		}),
		cache.addAll([...logos, OFFLINE_PAGE].map((path) => new Request(path, { cache: 'no-cache' })))
	]);
}

async function removeOldCaches() {
	const names = await caches.keys();
	await Promise.all(
		names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((n) => caches.delete(n))
	);
}

async function findKept(path: string) {
	const cache = await caches.open(CACHE);
	return cache.match(path, { ignoreVary: true });
}

async function openOfflinePage(request: Request) {
	const fresh = fetch(request);
	const kept = await findKept(OFFLINE_PAGE);
	if (!kept) return fresh;
	return Promise.race([
		fresh.catch(() => kept),
		new Promise<Response>((done) => setTimeout(() => done(kept), PATIENCE))
	]);
}

async function openPage(request: Request) {
	try {
		return await fetch(request);
	} catch (cause) {
		if (await findKept(OFFLINE_PAGE)) return Response.redirect(OFFLINE_PAGE);
		throw cause;
	}
}

// A new version waits until all pages of the old one are closed, as those still need its files.
self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(removeOldCaches()));

self.addEventListener('fetch', (event) => {
	const { request } = event;
	const { origin, pathname } = new URL(request.url);
	if (request.method !== 'GET' || origin !== self.location.origin) return;

	if (keptFiles.has(pathname)) {
		event.respondWith(findKept(pathname).then((kept) => kept ?? fetch(request)));
	} else if (request.mode === 'navigate') {
		event.respondWith(pathname === OFFLINE_PAGE ? openOfflinePage(request) : openPage(request));
	}
});
