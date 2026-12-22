import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildYouTubeSearchQuery,
  formatSetlistDate,
  YOUTUBE_SEARCH_QUERY_TEMPLATE,
} from "./youtube-search-query.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const inputPath = resolve(projectRoot, "data/harry-styles-setlists.json");
const outputPath = resolve(projectRoot, "data/harry-styles-media-discovery.json");

function createSearchUrl(baseUrl, query, queryParam = "q", extraParams = {}) {
  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(extraParams)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set(queryParam, query);
  return url.toString();
}

async function main() {
  const source = JSON.parse(await readFile(inputPath, "utf8"));
  if (!Array.isArray(source.setlists) || source.setlists.length !== source.total) {
    throw new Error(
      "The setlist dataset is missing or incomplete. Fetch all setlists before building media discovery links.",
    );
  }

  const concerts = source.setlists.map((setlist) => {
    const venue = setlist.venue?.name ?? "";
    const city = setlist.venue?.city?.name ?? "";
    const state = setlist.venue?.city?.state ?? "";
    const country = setlist.venue?.city?.country?.name ?? "";
    const date = formatSetlistDate(setlist.eventDate ?? "");
    const terms = ["Harry Styles", venue, city, country, date].filter(Boolean);
    const rawSets = Array.isArray(setlist.sets?.set) ? setlist.sets.set : [];
    const performanceSearches = rawSets.flatMap((set, setIndex) => {
      const songs = Array.isArray(set?.song) ? set.song : [];
      return songs.flatMap((song, songIndex) => {
        if (
          typeof song?.name !== "string" ||
          !song.name.trim() ||
          song.tape === true
        ) {
          return [];
        }

        const songName = song.name.trim();
        const query = buildYouTubeSearchQuery(
          songName,
          venue,
          city,
          setlist.eventDate ?? "",
        );
        return [
          {
            setIndex,
            songIndex,
            setName: set?.name ?? `Set ${setIndex + 1}`,
            songName,
            tape: song.tape === true,
            query,
            youtubeUrl: createSearchUrl(
              "https://www.youtube.com/results",
              query,
              "search_query",
            ),
          },
        ];
      });
    });

    return {
      setlistId: setlist.id,
      versionId: setlist.versionId,
      eventDate: setlist.eventDate,
      venue,
      city,
      country,
      setlistUrl: setlist.url ?? null,
      searches: {
        photos: createSearchUrl(
          "https://www.google.com/search",
          [...terms, "concert photos"].join(" "),
          "q",
          { tbm: "isch" },
        ),
      },
      performanceSearches,
    };
  });

  const dataset = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    source: {
      file: "harry-styles-setlists.json",
      totalConcerts: source.total,
      youtubeQueryTemplate: YOUTUBE_SEARCH_QUERY_TEMPLATE,
      totalSongPerformances: concerts.reduce(
        (total, concert) => total + concert.performanceSearches.length,
        0,
      ),
      excludedTapeTracks: source.setlists.reduce(
        (total, setlist) =>
          total +
          (Array.isArray(setlist.sets?.set) ? setlist.sets.set : []).reduce(
            (setTotal, set) =>
              setTotal +
              (Array.isArray(set?.song) ? set.song : []).filter(
                (song) => song?.tape === true,
              ).length,
            0,
          ),
        0,
      ),
      skippedUnnamedSongs: source.setlists.reduce(
        (total, setlist) =>
          total +
          (Array.isArray(setlist.sets?.set) ? setlist.sets.set : []).reduce(
            (setTotal, set) =>
              setTotal +
              (Array.isArray(set?.song) ? set.song : []).filter(
                (song) =>
                  song?.tape !== true &&
                  (typeof song?.name !== "string" || !song.name.trim()),
              ).length,
            0,
          ),
        0,
      ),
    },
    note: "Each YouTube link searches one song with the exact phrases 'harry styles' and 'live', followed by venue, city, and date. Search links are discovery shortcuts, not verified media records or permission to reuse results.",
    concerts,
  };
  const temporaryPath = `${outputPath}.tmp`;

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(temporaryPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
  await rename(temporaryPath, outputPath);
  console.log(
    `Created per-song YouTube and per-concert photo discovery links for ${concerts.length} concerts.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
