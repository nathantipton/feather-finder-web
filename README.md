# Feather Finder

![Banner](image.png)

Feather Finder is a personalized web application that grew out of my and my wife's shared passion for birding. The app leverages location-based technology, providing us and other users with a quick and easy tool to discover notable bird species in our vicinity.

---

### [https://www.feather-finder.com](https://www.feather-finder.com)

### Tech Stack

- SvelteKit 3 and Svelte 5
- Tailwind CSS 4 and shadcn-svelte
- Mapbox
- Algolia
- eBird API 2.0
- Firebase Analytics
- Vercel

### Features

- Map of rare or recent sightings that loads as you move it, filtered by period, bird or place
- Sightings of any species, as a heatmap when zoomed out
- Birds nearby that are new for you, from a life list imported from eBird that never leaves the browser
- When and where you saw a bird before, on a map
- Birding hotspots nearby, with recent birds and checklists for each one, and which ones have the most birds that are new for you

### Development

Needs Node 22.17 or newer. The environment variables are listed in `src/env.ts` and go in a `.env` file.

```bash
npm install
npm run dev
npm run check && npm run lint
npx playwright install chromium # once, for the tests that need a browser
npm test
```

### Tests

None of them need keys or a connection: eBird, Algolia and Mapbox are faked.

| Layer       | What it covers                                    | Where                   | Run                      |
| ----------- | ------------------------------------------------- | ----------------------- | ------------------------ |
| Unit        | Pure logic                                        | `src/**/*.test.ts`      | `npm run test:unit`      |
| Integration | API routes and page loaders, with a fake eBird    | `*.integration.test.ts` | `npm run test:unit`      |
| Component   | Components and pages in Chromium, with a fake map | `*.component.test.ts`   | `npm run test:component` |
| End-to-end  | A few whole journeys on the production build      | `tests/e2e`             | `npm run test:e2e`       |

Put a test in the lowest layer that can catch the problem. `npm run test:fast` runs all but the last one, and `npm run test:coverage` shows what they miss.

### Up Next

- [ ] User Accounts
- [ ] Favorites
- [ ] Recent Searches
- [ ] Share Found Observations
- [ ] Recommendations
