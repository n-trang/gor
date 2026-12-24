# Archive data

This directory contains the static JSON data read by the browser app and the
scripts that generate it.

- `setlists.json` is the setlist.fm API response plus artist and fetch
  metadata.
- `media-discovery.json` contains generated YouTube search URLs indexed by
  concert and song position.
- `youtube-candidates.json` is an optional output of the YouTube Data API
  collector. It is not loaded by the UI and its video candidates are
  unverified.

The repository's starter JSON files contain Gorillaz data. Configure another
artist in `archive.config.json`, then run `node scripts/fetch-setlists.mjs`
and `node scripts/build-media-discovery.mjs` to replace the first two files.
The UI staging script copies those files to the ignored `public/data/`
directory during `npm run dev` and `npm run build`.

Setlist data comes from the setlist.fm API. Review the
[setlist.fm API terms](https://www.setlist.fm/help/api-terms) before
redistributing or using the data, including for commercial purposes. The MIT
license in the repository applies to the code, not automatically to this data.
YouTube search links and optional candidate results do not establish that
recordings are authentic or may be reused.
