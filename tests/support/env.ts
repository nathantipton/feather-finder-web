export const FAKE_EBIRD_PORT = 4174;

/** Stands in for `.env`, so that tests never use real keys or reach real accounts. */
export const testEnv = {
	// SvelteKit writes these values to files, which a running dev server would pick up.
	KIT_OUT_DIR: '.svelte-kit/test',
	PRIVATE_EBIRD_API_KEY: 'test-ebird-key',
	PRIVATE_EBIRD_API_URL: `http://localhost:${FAKE_EBIRD_PORT}`,
	PRIVATE_ALGOLIA_ADMIN_KEY: 'test-admin-key',
	PRIVATE_ALGOLIA_ANALYTICS_KEY: 'test-analytics-key',
	PRIVATE_ALGOLIA_ANALYTICS_URL: `http://localhost:${FAKE_EBIRD_PORT}/algolia`,
	PUBLIC_MAPBOX_ACCESS_TOKEN: 'pk.test',
	PUBLIC_ALGOLIA_APP_ID: 'TESTAPP',
	PUBLIC_ALGOLIA_SEARCH_KEY: 'test-search-key',
	PUBLIC_FIREBASE_APIKEY: 'test',
	PUBLIC_FIREBASE_APPID: 'test',
	PUBLIC_FIREBASE_AUTHDOMAIN: 'test',
	PUBLIC_FIREBASE_MEASUREMENTID: 'test',
	PUBLIC_FIREBASE_MESSAGINGSENDERID: 'test',
	PUBLIC_FIREBASE_PROJECTID: 'test',
	PUBLIC_FIREBASE_STORAGEBUCKET: 'test'
};
