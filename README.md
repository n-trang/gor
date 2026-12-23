# Artist Concert Archive

A lightweight browser app for browsing an artist's concert setlists. It uses
static JSON data and has no application backend. Each person can fork the
project, configure it for one artist, and deploy their own copy.

## Run locally

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

To make a production build and preview it locally:

```sh
npm run build
npm run preview
```

## Build an archive for another artist

The project is currently configured for Harry Styles; it does not yet have a
single artist setting. To create your own version, fork or clone the repository
and update the artist-specific values below. The data filenames are currently
hard-coded, so keep their existing names for the simplest setup.

1. **Find the artist's setlist.fm MBID.** Confirm it identifies the correct
   artist, not another artist with a similar name.
2. **Configure setlist collection** in `scripts/fetch-setlists.mjs`. Replace
   the artist name and MBID in the `artist` object. Keep the output path
   `data/harry-styles-setlists.json` unchanged unless you also update every
   reference to that file in the project.
3. **Configure YouTube searches** in `scripts/youtube-search-query.mjs`.
   Replace the `Harry Styles` search prefix and update the template to match
   your artist. For example:

   ```text
   Artist Name {song name} {city name} {year}
   ```

   Update the matching note in `scripts/build-media-discovery.mjs` as well.
4. **Update the visible branding** in `index.html` (page title and description)
   and `src/main.ts` (the brand initials and accessible label). You can also
   rename the `name` in `package.json`; that is optional and does not change
   what appears in the browser.
5. **Add your setlist.fm API key** to the ignored `.env.local` file in the
   project root:

   ```text
   SETLISTFM_API_KEY=your-key
   ```

   Alternatively, set `SETLISTFM_API_KEY` in your shell environment. Never
   commit or publish the key.
6. **Fetch data and generate searches:**

   ```sh
   node scripts/fetch-setlists.mjs
   node scripts/build-media-discovery.mjs
   npm run dev
   ```

   Check the artist name and a few concerts, setlists, and generated YouTube
   searches in the app. Build the production site with `npm run build`; the
   deployable static site is written to `dist/`.

The app and scripts load the setlist and discovery files by their current
Harry Styles filenames. If you choose new filenames, update the paths together
in `scripts/build-media-discovery.mjs`, `scripts/stage-ui-data.mjs`,
`src/main.ts`, and `scripts/fetch-youtube-candidates.mjs` (the last is optional).
The optional YouTube candidate collector also uses artist-specific output
filenames; it is not required to run the archive.

Before publishing this repository as a reusable template, add a license that
states how others may use the code; public visibility alone does not grant
reuse permission. Review the [setlist.fm API terms](https://www.setlist.fm/help/api-terms)
before publishing setlist data, since code and data may have different terms.
YouTube search links are discovery shortcuts, not verified recordings or
permission to reuse media.
