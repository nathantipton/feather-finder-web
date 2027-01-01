# Feather Finder

![Banner](image.png)

Feather Finder is a personalized web application that grew out of my and my wife's shared passion for birding. The app leverages location-based technology, providing us and other users with a quick and easy tool to discover notable bird species in our vicinity.

---

### [https://feather-finder.com](https://feather-finder.com)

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
- Birding hotspots nearby, with recent birds and checklists for each one

### Development

Needs Node 22.17 or newer. The environment variables are listed in `src/env.ts` and go in a `.env` file.

```bash
npm install
npm run dev
npm run check && npm run lint
npx playwright install chromium # once, for the browser tests
npm test
```

### Up Next

- [ ] User Accounts
- [ ] Favorites
- [ ] Recent Searches
- [ ] Share Found Observations
- [ ] Recommendations
