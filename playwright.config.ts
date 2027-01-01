import { defineConfig, devices } from '@playwright/test';
import { FAKE_EBIRD_PORT, testEnv } from './tests/support/env.ts';

const port = 4173;

export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	workers: 4,
	use: {
		...devices['Desktop Chrome'],
		baseURL: `http://localhost:${port}`,
		geolocation: { latitude: 35.78, longitude: -78.72 },
		permissions: ['geolocation'],
		colorScheme: 'dark',
		// It would get between the tests and the faked network. The offline tests turn it on.
		serviceWorkers: 'block',
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure'
	},
	webServer: [
		{
			command: 'node tests/support/fake-ebird.ts',
			url: `http://localhost:${FAKE_EBIRD_PORT}/health`
		},
		{
			command: `npm run build && npm run preview -- --port ${port} --strictPort`,
			port,
			timeout: 120_000,
			env: testEnv
		}
	]
});
