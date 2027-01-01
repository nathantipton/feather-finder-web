import { createServer } from 'node:http';
import { FAKE_EBIRD_PORT, testEnv } from './env.ts';
import { createHotspot, createSightings } from './fixtures.ts';

/** The parts of the eBird API that the end-to-end tests touch. */
const routes: [RegExp, (match: RegExpMatchArray, query: URLSearchParams) => unknown][] = [
	[/^\/data\/obs\/geo\/recent(\/notable)?$/, () => createSightings()],
	[
		/^\/data\/nearest\/geo\/recent\/(\w+)$/,
		([, code]) => createSightings().filter((o) => o.speciesCode === code)
	],
	[
		/^\/data\/obs\/(L\d+)\/recent$/,
		([, locId]) => createSightings().filter((o) => o.locId === locId)
	],
	[
		/^\/ref\/hotspot\/geo$/,
		() => [
			createHotspot(),
			createHotspot({
				locId: 'L2',
				locName: 'Lake Crabtree',
				lat: 35.84,
				lng: -78.79,
				numSpeciesAllTime: 250
			})
		]
	],
	[
		/^\/ref\/hotspot\/info\/(L2)$/,
		([, locId]) => ({
			locId,
			name: 'Lake Crabtree',
			latitude: 35.84,
			longitude: -78.79,
			countryName: 'United States',
			subnational1Name: 'North Carolina',
			subnational2Name: 'Wake',
			isHotspot: true
		})
	],
	[
		/^\/product\/lists\/L\d+$/,
		() => [{ subId: 'S2', numSpecies: 34, isoObsDate: '2026-12-31 08:00' }]
	],
	[/^\/product\/spplist\/L\d+$/, () => ['snogoo', 'baleag', 'norcar']],
	[
		/^\/ref\/taxonomy\/ebird$/,
		(_, query) =>
			createSightings()
				.filter((o) => [o.speciesCode, null].includes(query.get('species')))
				.slice(0, query.has('species') ? 1 : undefined)
				.map((o) => ({ ...o, category: 'species', familyComName: 'Test Family' }))
	]
];

createServer((request, response) => {
	const url = new URL(request.url ?? '/', 'http://localhost');
	const send = (status: number, body: unknown) => {
		response.writeHead(status, { 'content-type': 'application/json' });
		response.end(JSON.stringify(body));
	};
	if (url.pathname === '/health') return send(200, 'ok');
	if (url.pathname === '/algolia/2/searches') return send(200, { searches: [] });
	if (request.headers['x-ebirdapitoken'] !== testEnv.PRIVATE_EBIRD_API_KEY) return send(403, {});
	for (const [pattern, handle] of routes) {
		const match = url.pathname.match(pattern);
		if (match) return send(200, handle(match, url.searchParams));
	}
	send(404, {});
}).listen(FAKE_EBIRD_PORT);
