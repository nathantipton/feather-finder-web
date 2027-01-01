import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import { testEnv } from './tests/support/env.ts';
import viteConfig from './vite.config.ts';

// These win over `.env`, which is only read after this.
Object.assign(process.env, testEnv);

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
