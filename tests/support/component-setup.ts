import { vi } from 'vitest';
import '../../src/routes/layout.css';
import { appPage } from './app-page';

// Components run without the SvelteKit router, so what they ask of it is replaced here.
vi.mock('$app/state', async () => {
	const { appPage } = await import('./app-page');
	return { page: appPage };
});
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

appPage.url = new URL('http://localhost/');
