import { browser, dev } from '$app/env';
import {
	PUBLIC_ALGOLIA_APP_ID,
	PUBLIC_ALGOLIA_SEARCH_KEY,
	PUBLIC_FIREBASE_APIKEY,
	PUBLIC_FIREBASE_APPID,
	PUBLIC_FIREBASE_AUTHDOMAIN,
	PUBLIC_FIREBASE_MEASUREMENTID,
	PUBLIC_FIREBASE_MESSAGINGSENDERID,
	PUBLIC_FIREBASE_PROJECTID,
	PUBLIC_FIREBASE_STORAGEBUCKET
} from '$app/env/public';

const enabled = browser && !dev;

async function loadFirebase() {
	const [{ initializeApp }, { getAnalytics, logEvent }] = await Promise.all([
		import('firebase/app'),
		import('firebase/analytics')
	]);
	const analytics = getAnalytics(
		initializeApp({
			apiKey: PUBLIC_FIREBASE_APIKEY,
			authDomain: PUBLIC_FIREBASE_AUTHDOMAIN,
			projectId: PUBLIC_FIREBASE_PROJECTID,
			storageBucket: PUBLIC_FIREBASE_STORAGEBUCKET,
			messagingSenderId: PUBLIC_FIREBASE_MESSAGINGSENDERID,
			appId: PUBLIC_FIREBASE_APPID,
			measurementId: PUBLIC_FIREBASE_MEASUREMENTID
		})
	);
	return (name: string, data?: Record<string, unknown>) => logEvent(analytics, name, data);
}

async function loadInsights() {
	const { default: insights } = await import('search-insights');
	insights('init', { appId: PUBLIC_ALGOLIA_APP_ID, apiKey: PUBLIC_ALGOLIA_SEARCH_KEY });
	return insights;
}

let firebase: ReturnType<typeof loadFirebase> | undefined;
let insights: ReturnType<typeof loadInsights> | undefined;

/** Analytics must never break the app, for example when an ad blocker stops it loading. */
function ignoreFailure(promise: Promise<unknown>) {
	promise.catch((cause) => console.warn('Analytics unavailable', cause));
}

/** Starts Firebase Analytics, which records page views by itself. */
export function initAnalytics() {
	if (enabled) ignoreFailure((firebase ??= loadFirebase()));
}

/** The search that led to the species that is being looked at. */
let lastSelection: { speciesCode: string; queryID: string } | undefined;

/** Records which search result was picked, so Algolia can learn from it. */
export function trackSpeciesSelected(
	speciesCode: string,
	position: number,
	queryID: string | undefined,
	source: 'Page' | 'Preview'
) {
	if (!enabled) return;
	ignoreFailure(
		(firebase ??= loadFirebase()).then((log) => log('species_selected', { speciesCode }))
	);
	lastSelection = queryID ? { speciesCode, queryID } : undefined;
	if (!queryID) return;

	ignoreFailure(
		(insights ??= loadInsights()).then((send) =>
			send('clickedObjectIDsAfterSearch', {
				index: 'species',
				eventName: `Object Clicked in Search Results ${source}`,
				queryID,
				objectIDs: [speciesCode],
				positions: [position]
			})
		)
	);
}

/**
 * Records that a search was successful: the visitor went on to open a sighting of the bird they
 * picked. Counts once per search, and does nothing when they got to the bird another way.
 */
export function trackSightingOpened(speciesCode: string) {
	if (!enabled || lastSelection?.speciesCode !== speciesCode) return;
	const { queryID } = lastSelection;
	lastSelection = undefined;

	ignoreFailure(
		(insights ??= loadInsights()).then((send) =>
			send('convertedObjectIDsAfterSearch', {
				index: 'species',
				eventName: 'Sighting Opened After Search',
				queryID,
				objectIDs: [speciesCode]
			})
		)
	);
}
