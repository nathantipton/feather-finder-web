# Feather Finder

**Find the birds near you that you have never seen.** Feather Finder puts recent [eBird](https://ebird.org) sightings on a map, compares them with your own life list, and tells you which place to visit next.

**[www.feather-finder.com](https://www.feather-finder.com)**

![Birding hotspots in New York City, sorted by how many birds there are new for the visitor](docs/hotspots.jpg)

It grew out of my and my wife's shared passion for birding.

## What it does

- **New for you.** Import your life list from eBird, or mark birds as seen. The map, the home page and the hotspots then point out what is missing from it.
- **Sightings on a map.** Rare birds or all birds, filtered by period, bird or place. More load as you move the map.
- **Any species.** See where a bird was reported lately, as a heatmap when zoomed out.
- **Hotspots.** Places to go birding, with their recent birds and checklists.
- **Your own history.** When and where you saw a bird before.
- **Works in the field.** Add it to your home screen, and your life list and past sightings open without a signal.

| Snowy Owls of the last 30 days                                             | Your own sightings of a bird                                           |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![Heatmap of Snowy Owl sightings around the Great Lakes](docs/heatmap.jpg) | ![Map and list of earlier Blue Jay sightings](docs/your-sightings.jpg) |

<sub>The life list and the sightings on it are made up.</sub>

## How it works

**The life list never leaves the browser.** There are no accounts. The export from eBird is read on the device: the species go in `localStorage`, and every sighting in IndexedDB, as years of birding don't fit in the former. eBird reports subspecies under their own codes, so birds are compared by species and not by code alone.

**The map only loads what is missing.** eBird answers with sightings in a circle of up to 50 km. The app keeps track of the circles it has loaded, looks for gaps in the view, and fills those with as few searches as it can. If that takes too many, it asks to zoom in.

**Requests are shared.** The browser rounds coordinates to about a kilometer before it asks for anything. Visitors who look at the same area then get the same answer from the CDN, and eBird only gets a rough location. The eBird key stays on the server.

**Search knows which birds are common.** In Algolia, species that match equally well are ranked by the number of US states that have recorded them, so "jay" starts with the Blue Jay. Scientific names and birder codes such as RTHA work too.

**Trends don't reveal what people type.** Popular searches are matched to a species first, and only the bird is shown.

**Shared links show a map.** The preview of a bird or hotspot is drawn with its latest sightings, and a link to a part of the map shows that part. The server adds the name and the logo. The CDN keeps each picture for a day.

**Offline shows only what stays true.** A service worker keeps the app's own files and the life list page. Without a connection every address leads there. Sightings are not kept, as old ones would look like new ones.

**Colors are tested.** Unit tests check the contrast of text, buttons and map markers in both themes against WCAG AA.

## Built with

SvelteKit 3 and Svelte 5, TypeScript, Tailwind CSS 4, shadcn-svelte, Mapbox GL, Algolia, the eBird API 2.0, Firebase Analytics, Vitest and Playwright. Hosted on Vercel.

## Development

Needs Node 22.17 or newer, and keys for eBird, Mapbox, Algolia and Firebase. The variables are listed in [`src/env.ts`](src/env.ts) and go in a `.env` file.

```bash
npm install
npm run dev
npm run check && npm run lint
npx playwright install chromium # once, for the tests that need a browser
npm test
```

## Tests

None of them need keys or a connection: eBird, Algolia and Mapbox are faked.

| Layer       | What it covers                                    | Where                   | Run                      |
| ----------- | ------------------------------------------------- | ----------------------- | ------------------------ |
| Unit        | Pure logic                                        | `src/**/*.test.ts`      | `npm run test:unit`      |
| Integration | API routes and page loaders, with a fake eBird    | `*.integration.test.ts` | `npm run test:unit`      |
| Component   | Components and pages in Chromium, with a fake map | `*.component.test.ts`   | `npm run test:component` |
| End-to-end  | A few whole journeys on the production build      | `tests/e2e`             | `npm run test:e2e`       |

Put a test in the lowest layer that can catch the problem. `npm run test:fast` runs all but the last one, and `npm run test:coverage` shows what they miss.
