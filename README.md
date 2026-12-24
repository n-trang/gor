# Artist Concert Archive

A static, browser-based archive for concert setlists. Fork this project to
create an archive for an artist: configure the artist once, fetch the
setlists, generate song-level YouTube search links, and deploy the site.
The app has no application backend.

## Quick start

Requirements: Node.js 20 or newer and npm.

```sh
npm ci
npm run dev
```

The starter includes Gorillaz data, so it displays immediately. To use another
artist, follow [Configure an artist](#configure-an-artist) and replace the
bundled data before running the app.

## Configure an artist

Edit [`archive.config.json`](./archive.config.json):

```json
{
  "artist": {
    "name": "Artist Name",
    "mbid": "00000000-0000-0000-0000-000000000000"
  }
}
```

- `name` is displayed in page headings and included in generated YouTube
  searches.
- `mbid` is the artist's MusicBrainz Identifier used by setlist.fm. Find it on
  the artist's setlist.fm page and confirm it identifies the intended artist.

Add a setlist.fm API key to `.env.local` in the repository root, or set
`SETLISTFM_API_KEY` in your shell:

```text
SETLISTFM_API_KEY=your-key
```

Then fetch that artist's setlists and generate search links:

```sh
node scripts/fetch-setlists.mjs
node scripts/build-media-discovery.mjs
```

The first script writes `data/setlists.json` only if all records reported by
the API were fetched successfully. The second writes
`data/media-discovery.json`, with a YouTube search link for each named,
non-tape song performance. Search queries use this format:
`{artist} {song name} {city} {year} (Live)`.

The included starter data belongs to Gorillaz. When configuring a different
artist, fetch and regenerate both files before running or building the site;
otherwise the app will continue to show the bundled Gorillaz data.
If you previously used the optional YouTube candidate collector, archive or
remove `data/youtube-candidates.json` before running it for another artist so
results from the previous artist are not mixed into its progress file.

## Run and build

```sh
npm run dev
npm run build
npm run preview
```

`npm run build` type-checks the app, copies the two JSON data files from
`data/` to `public/data/`, and builds the static site into `dist/`. `public/data/`
is generated and ignored by Git.

## Optional: YouTube candidate collection

The optional collector queries YouTube Data API v3 for candidate videos. It
does not download media, and results are unverified until reviewed.

1. Create a Google API key with YouTube Data API v3 enabled. Restrict the key
   appropriately.
2. Put it in `.env.youtube.local` or set `YOUTUBE_API_KEY` in the environment.
3. Preview work without reading the key or sending API requests:

   ```sh
   node scripts/fetch-youtube-candidates.mjs --dry-run
   ```

4. Run searches:

   ```sh
   node scripts/fetch-youtube-candidates.mjs
   ```

Progress is saved in `data/youtube-candidates.json`; searches can resume on a
later run. The collector permits at most 90 searches per Pacific Time day, and
`--limit=N` lowers the number used in one run.

## Deploy

The included GitHub Actions workflow builds and deploys `dist/` to GitHub
Pages when changes are pushed to `master`. If your default branch has another
name, update `.github/workflows/deploy.yml`. Enable GitHub Pages with GitHub
Actions as the deployment source in the repository settings.

The browser app is implemented in [`src/main.ts`](./src/main.ts) and styled in
[`src/style.css`](./src/style.css). Data collection and staging scripts are in
[`scripts/`](./scripts/).

## Data, terms, and license

The code is licensed under MIT; see [`LICENSE`](./LICENSE). That license does
not grant rights to artist names, trademarks, setlist data, or media.

The bundled Gorillaz setlist data was obtained from the setlist.fm API. Review
the [setlist.fm API terms](https://www.setlist.fm/help/api-terms) before
redistributing, republishing, or using setlist data commercially. Data and
code may have different terms. YouTube search links are discovery shortcuts,
not verified recordings or permission to reuse search results. See
[`data/README.md`](./data/README.md) for the dataset files and their sources.

Before publishing a fork, review the data terms, set the artist configuration,
replace the bundled setlist and discovery data, and update the site attribution
in the page templates in `src/main.ts`.
