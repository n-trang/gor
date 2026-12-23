# Gorillaz Concert Archive

A lightweight browser app for browsing Gorillaz concert setlists. It uses
static JSON data and has no application backend.

The app displays the static data snapshot in these files. Refresh it by running
the setlist fetch and media discovery scripts below.

## What the UI does

The home page lets users pick a random concert by year. The full archive page
lists concerts newest first, grouped by year. Users can:

- Choose a year to randomly select one of its concerts.
- Browse all past concerts, grouped by year, on the full archive page.
- Select a concert to inspect its venue, date, tour, source, and setlist.
- Open a YouTube search for an eligible song performance.

Selecting a year automatically picks a random concert from that year's results.
Tape tracks and unnamed songs do not get YouTube search links. Search links are
discovery shortcuts; they are not verified recordings or permission to reuse
media.

## Data files

- `gorillaz-setlists.json` contains the complete setlist.fm response and
  metadata about when it was fetched.
- `gorillaz-media-discovery.json` contains generated YouTube search URLs
  indexed by concert and song position.
- `gorillaz-youtube-candidates.json` is an optional output from the
  YouTube Data API candidate collector. It is not loaded by the UI and its
  results are unverified.

The UI loads the first two files. `npm run dev` and `npm run build` run
`scripts/stage-ui-data.mjs`, which copies them to the ignored `public/data/`
directory for the browser.

## Refresh setlist data

Add a setlist.fm API key to the workspace-root `.env.local` file:

```text
SETLISTFM_API_KEY=your-key
```

Alternatively, provide `SETLISTFM_API_KEY` in the environment. Then run:

```sh
node scripts/fetch-setlists.mjs
node scripts/build-media-discovery.mjs
```

The first command fetches all pages from the setlist.fm artist-setlists API.
It writes the dataset only when the number of fetched records matches the API's
reported total. The second command builds one YouTube search per named,
non-tape song performance, using the query format
`Gorillaz {song name} {city} {year} (Live)`.

Requests are paginated and spaced 550 ms apart. The setlist collector retries
rate-limit and server errors up to three times. API keys in `.env.local` are
excluded by `.gitignore`.

The raw dataset preserves setlist.fm fields such as encore boundaries, cover
credits, song notes, source URLs, and setlist/version IDs. Review the
[setlist.fm API terms](https://www.setlist.fm/help/api-terms) before publishing
or using the data commercially.

## Optional YouTube candidate collection

The YouTube collector searches for candidate videos using YouTube Data API v3.
Add a restricted API key to `.env.youtube.local`:

```text
YOUTUBE_API_KEY=your-key
```

Or provide `YOUTUBE_API_KEY` in the environment. First preview pending work
without reading the key or sending API requests:

```sh
node scripts/fetch-youtube-candidates.mjs --dry-run
```

Run the collector with:

```sh
node scripts/fetch-youtube-candidates.mjs
```

It saves progress to `data/gorillaz-youtube-candidates.json` and resumes
unfinished searches on later runs. It limits itself to 90 search calls per
Pacific Time day; `--limit=N` can lower the number used in one run. Results
contain candidate metadata and links only. The script does not download video
streams, and candidates must be checked before being described as verified
concert footage.

## Development

Requirements: Node.js and npm.

```sh
npm run dev
npm run build
npm run preview
```

- `npm run dev` stages the UI data and starts Vite.
- `npm run build` type-checks the TypeScript, stages data, and creates the
  production build.
- `npm run preview` serves the production build locally.

The browser app is implemented in `src/main.ts` and styled in
`src/style.css`. `index.html` is the single-page entry point. Concert and
YouTube discovery data is parsed and validated in the browser; app state is
kept in memory.
