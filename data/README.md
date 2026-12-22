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
performance and one photo-search link per concert. YouTube query terms follow
the requested pattern: song name, the exact phrases `"harry styles"` and
`"live"`, venue name, city name, then date.
Tape tracks and song entries without a title are excluded from
live-performance searches; their counts are recorded in the discovery file.
These are discovery shortcuts, not verified media. The
separate `harry-styles-media.json` file is the curated-media catalog; it
currently contains a small, source-linked pilot and should only be expanded
with checked titles, creators, and rights information.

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
ignored `public/data` directory. The UI supports concert search, visible year
filters with counts, randomly selecting a concert from the current results,
setlist inspection, source links, media search links, and a compact
data-quality summary.
