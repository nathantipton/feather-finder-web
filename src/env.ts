import { defineEnvVars } from '@sveltejs/kit/env';

// Public values are inlined at build time, private ones are read at runtime on the server.
const publicVar = { public: true, static: true } as const;

export const variables = defineEnvVars({
	PRIVATE_EBIRD_API_KEY: { description: 'eBird API 2.0 key, from https://ebird.org/api/keygen' },
	PRIVATE_EBIRD_API_URL: {
		description: 'Only set by tests, to use a fake eBird',
		schema: (value) => value ?? 'https://api.ebird.org/v2'
	},
	PRIVATE_ALGOLIA_ADMIN_KEY: {
		description: 'Algolia admin key, for the dev-only /admin page. Not needed in production',
		schema: (value) => value ?? ''
	},
	PRIVATE_ALGOLIA_ANALYTICS_KEY: {
		description:
			'Algolia key with only the `analytics` permission, for trending searches. Without it, the admin key is used',
		schema: (value) => value ?? ''
	},
	PRIVATE_ALGOLIA_ANALYTICS_URL: {
		description: 'Only set by tests, to use fake search statistics',
		schema: (value) => value ?? 'https://analytics.us.algolia.com'
	},

	PUBLIC_MAPBOX_ACCESS_TOKEN: publicVar,
	PUBLIC_ALGOLIA_APP_ID: publicVar,
	PUBLIC_ALGOLIA_SEARCH_KEY: publicVar,

	PUBLIC_FIREBASE_APIKEY: publicVar,
	PUBLIC_FIREBASE_APPID: publicVar,
	PUBLIC_FIREBASE_AUTHDOMAIN: publicVar,
	PUBLIC_FIREBASE_MEASUREMENTID: publicVar,
	PUBLIC_FIREBASE_MESSAGINGSENDERID: publicVar,
	PUBLIC_FIREBASE_PROJECTID: publicVar,
	PUBLIC_FIREBASE_STORAGEBUCKET: publicVar
});
