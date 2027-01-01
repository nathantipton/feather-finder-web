import { defineConfig, devices } from '@playwright/test';

const port = 4173;

export default defineConfig({
	testDir: 'tests',
	fullyParallel: true,
	workers: 4,
	use: {
		...devices['Desktop Chrome'],
		baseURL: `http://localhost:${port}`,
		geolocation: { latitude: 35.78, longitude: -78.64 },
		permissions: ['geolocation'],
		screenshot: 'only-on-failure'
	},
	webServer: {
		command: `npm run build && npm run preview -- --port ${port} --strictPort`,
		port,
		timeout: 120_000
	}
});
