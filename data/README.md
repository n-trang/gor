# Harry Styles concert data

Paste your API key after `SETLISTFM_API_KEY=` in the workspace-root
`.env.local` file, then run `node scripts/fetch-setlists.mjs` to fetch all pages
from the setlist.fm artist-setlists API. The collector writes
`harry-styles-setlists.json` only after it has fetched the number of records
reported by the API. `.env.local` is excluded by `.gitignore`.
Requests are paginated and spaced 550 ms apart to stay below the API's 2
requests/second and 1,440 requests/day limits.

The dataset keeps each setlist.fm setlist object intact in `setlists`, including
its date, venue and city, tour, song sets, source URL, and setlist/version IDs.
Keeping the source shape avoids losing details such as encore boundaries,
cover credits, or song notes. The root metadata records the artist, API source,
fetch time, total, and page size.

This is setlist data only; the API does not provide a gallery of fan photos or
videos. Media should be collected as separately attributed links to their
original platforms. Check the [setlist.fm API terms](https://www.setlist.fm/help/api-terms)
before publishing or using the data commercially.

Run `node scripts/build-media-discovery.mjs` after fetching setlists to create
`harry-styles-media-discovery.json`, containing one YouTube search per song
performance. YouTube query terms follow
the requested pattern: `harry styles live`, song name, city name, venue
(stadium) name, then date.
Tape tracks and song entries without a title are excluded from
live-performance searches; their counts are recorded in the discovery file.
These are discovery shortcuts, not verified media records or permission to reuse results.

For automated video discovery, enable YouTube Data API v3 in a Google Cloud
project, paste its restricted API key into `.env.youtube.local`, and run
`node scripts/fetch-youtube-candidates.mjs`. Run it with `--dry-run` first to
see the remaining work without reading a key or sending requests. YouTube's default quota permits
100 `search.list` calls per day; this collector caps itself at 90 and records
progress so it can resume on later days. The current archive's exact number of
searches is recorded in `harry-styles-media-discovery.json`; tape tracks are
excluded because they are not Harry Styles live performances. Search results
are unverified candidates, not confirmed concert footage or permission to
republish.
The collector stores YouTube IDs, metadata, and links only; it never downloads
video streams or saves recordings locally. Use links or YouTube embeds, and
leave the media hosted by its creator.

## Minimal UI

Run `npm run dev` for the local proof of concept or `npm run build` to validate
and build it. The startup/build step stages the three JSON files into the
ignored `public/data` directory. The UI supports visible year
filters with counts, randomly selecting a concert from the current results,
setlist inspection, and per-song YouTube search links.

I’ll map the app’s parts, data flow, and user-facing behavior into a product-oriented overview.

Read 
Completed with input: {
  "path": "/home/tn/temp/automation/package.json"
}

Read 
Completed with input: {
  "path": "/home/tn/temp/automation/data/README.md"
}

Read , lines 280 to 430
Completed with input: {
  "path": "/home/tn/temp/automation/src/main.ts",
  "view_range": [
    280,
    430
  ]
}

Read , lines 430 to 720
Completed with input: {
  "path": "/home/tn/temp/automation/src/main.ts",
  "view_range": [
    430,
    720
  ]
}

Read , lines 1 to 180
Completed with input: {
  "path": "/home/tn/temp/automation/src/style.css",
  "view_range": [
    1,
    180
  ]
}

The structure is simple enough to explain as a chain: source data → staging → app loading → rendering → styling, with temporary UI trimming layered on top.## Product overview

This is a small, browser-based archive for Harry Styles concerts.

Users can:

- Filter concerts by year
- Browse concerts in a list
- Pick a random concert
- Inspect a concert’s setlist
- Follow source, photo, and video links
- Temporarily hide interface sections using **Trim UI**

It is currently a **proof of concept**, not a customer-facing production application.

## Technical structure

### 1. Entry point

`index.html` provides the browser document and a single mount point:

```html
<div id="app"></div>
```

`src/main.ts` owns the application.

`src/style.css` owns the visual design and responsive layout.

This is intentionally lightweight: it does not use React, Vue, or another UI framework.

---

## 2. Data sources

There are three datasets:

- Setlists
- Media discovery links

They live in `data/`, for example:

- `harry-styles-setlists.json`
- `harry-styles-media-discovery.json`

Think of them as:

| Dataset | Purpose |
|---|---|
| Setlists | Concert dates, venues, cities, tours, and songs |
| Discovery | Generated YouTube searches for individual song performances |

The scripts in `scripts/` collect or prepare this data.

At build or development startup, `package.json` uses `stage-ui-data.mjs` to copy the JSON files into `public/data`, where the browser can load them.

---

## 3. Application flow

The application follows one simple sequence:

1. Load the setlist and YouTube discovery datasets
2. Convert them into normalized TypeScript objects
3. Check that the setlist count is internally consistent
4. Render the year filters and concert list
5. Render the selected concert’s setlist and YouTube searches
6. Re-render when the year or selected concert changes

The central state is:

- `concerts`: all available shows
- `selectedId`: the currently open concert
- `selectedYear`: the active year filter
- `searchesByConcert`: generated searches grouped by concert

There is no database or server-side application state. The browser holds everything in memory.

---

## 4. UI structure

The current page is divided into:

- A top header with the archive name and Trim UI control
- A year-filter and concert list panel
- A selected-concert detail panel
- A setlist
- A footer

Recently removed areas include:

- The large introductory banner
- The data-quality dashboard
- The concert search field
- The media section and curated media catalog

This is why the workspace now appears as a more direct split between browsing and details.

---

## 5. Rendering model

`src/main.ts` creates and updates HTML dynamically with the browser DOM.

Some important rendering functions are:

- `getFilteredConcerts`: applies the selected year
- `renderYearFilters`: creates year buttons and counts
- `renderList`: creates the left-side concert list
- `renderSetlist`: creates set sections and songs
- `renderDetail`: creates the concert header and content
- `render`: coordinates a full UI refresh

When a user selects another year or concert, the app updates the relevant page areas rather than navigating to another page.

---

## 6. Styling

`src/style.css` is responsible for:

- Typography
- Colors
- Page spacing
- Desktop and mobile layouts
- Concert cards
- Setlist rows
- Media rows
- Trim UI controls
- Responsive behavior

The layout uses CSS Grid for the main two-panel workspace and CSS media queries to stack it on smaller screens.

---

## 7. Trim UI feature

The **Trim UI** feature is a product-experiment tool rather than part of the archive data.

It:

- Marks removable interface elements with `data-ui-block`
- Highlights elements in selection mode
- Hides a clicked element
- Supports Undo and Reset
- Saves choices in browser `localStorage`
- Restores those choices on the next visit

This means the trimming choices are personal to the current browser and do not modify the source code or affect other users.

---

## 8. Build process

Vite is the development server and production bundler.

The key commands are:

- `npm run dev`: stage data and start the local app
- `npm run build`: type-check, stage data, and create a production build
- `npm run preview`: preview the built app

The main PM takeaway is that this is a **small, data-rich interface prototype with no backend**:

- Data is collected through scripts
- Data is stored as JSON
- The browser loads and renders that data
- Styling remains separate
- UI experiments persist locally
- External media remains hosted on the original platforms