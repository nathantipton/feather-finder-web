// First, because the Vite config depends on it.
import './tests/support/use-test-env.ts';

import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
	viteConfig,
	defineConfig({
		test: {
			expect: { requireAssertions: true, poll: { timeout: 3000 } },
			restoreMocks: true,
			unstubGlobals: true,
			coverage: {
				include: ['src/**/*.{ts,svelte}'],
				exclude: ['src/lib/components/ui/**', 'src/**/*.test.ts', 'src/**/*.d.ts']
			},
			projects: [
				{
					extends: true,
					test: {
						name: 'unit',
						environment: 'node',
						include: ['src/**/*.test.ts'],
						exclude: ['src/**/*.{integration,component}.test.ts']
					}
				},
				{
					extends: true,
					test: {
						name: 'integration',
						environment: 'node',
						include: ['src/**/*.integration.test.ts']
					}
				},
				{
					extends: true,
					// Finding a dependency during the run would reload Svelte and fail the tests.
					optimizeDeps: {
						entries: ['src/**/*.svelte', 'src/**/*.component.test.ts'],
						// The cache doesn't notice new imports.
						force: true
					},
					test: {
						name: 'component',
						include: ['src/**/*.component.test.ts'],
						setupFiles: ['./tests/support/component-setup.ts'],
						browser: {
							enabled: true,
							headless: true,
							provider: playwright(),
							viewport: { width: 1280, height: 720 },
							instances: [{ browser: 'chromium' }]
						}
					}
				}
			]
		}
	})
);
