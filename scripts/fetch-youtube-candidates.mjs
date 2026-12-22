import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildYouTubeSearchQuery,
  YOUTUBE_SEARCH_QUERY_TEMPLATE,
} from "./youtube-search-query.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const keyPath = resolve(projectRoot, ".env.youtube.local");
const sourcePath = resolve(projectRoot, "data/harry-styles-setlists.json");
const outputPath = resolve(projectRoot, "data/harry-styles-youtube-candidates.json");
const dailySearchLimit = 90;

const delay = (milliseconds) =>
  new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));

function pacificDate(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getRunLimit() {
  const option = process.argv.find((argument) => argument.startsWith("--limit="));
  if (!option) return dailySearchLimit;

  const value = Number(option.slice("--limit=".length));
  if (!Number.isInteger(value) || value < 1) {
    throw new Error("--limit must be a positive whole number.");
  }
  return Math.min(value, dailySearchLimit);
}

async function loadApiKey() {
  const environmentKey = process.env.YOUTUBE_API_KEY?.trim();
  if (environmentKey) return environmentKey;

  let contents;
  try {
    contents = await readFile(keyPath, "utf8");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return undefined;
    }
    throw error;
  }

  const entry = contents
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.startsWith("YOUTUBE_API_KEY="));

  if (!entry) return undefined;

  let key = entry.slice("YOUTUBE_API_KEY=".length).trim();
  if (
    key.length >= 2 &&
    ((key.startsWith('"') && key.endsWith('"')) ||
      (key.startsWith("'") && key.endsWith("'")))
  ) {
    key = key.slice(1, -1);
  }
  return key || undefined;
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return fallback;
    }
    throw error;
  }
}

async function saveState(state) {
  const temporaryPath = `${outputPath}.tmp`;
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(temporaryPath, outputPath);
}

function buildPerformances(setlists) {
  return setlists.flatMap((setlist) => {
    const venue = setlist.venue?.name ?? "";
    const city = setlist.venue?.city?.name ?? "";
    const state = setlist.venue?.city?.state ?? "";
    const country = setlist.venue?.city?.country?.name ?? "";
    const countryCode = setlist.venue?.city?.country?.code ?? "";
    const sets = Array.isArray(setlist.sets?.set) ? setlist.sets.set : [];

    return sets.flatMap((set, setIndex) => {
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
        return [
          {
            performanceId: `${setlist.id}:${setIndex}:${songIndex}`,
            setlistId: setlist.id,
            versionId: setlist.versionId,
            eventDate: setlist.eventDate,
            venue,
            city,
            state,
            country,
            countryCode,
            setName: set?.name ?? `Set ${setIndex + 1}`,
            setIndex,
            songIndex,
            songName,
            tape: song.tape === true,
            setlistUrl: setlist.url ?? null,
            query: buildYouTubeSearchQuery(
              songName,
              venue,
              city,
              setlist.eventDate ?? "",
            ),
          },
        ];
      });
    });
  });
}

async function searchVideos(apiKey, query, regionCode) {
  const url = new URL("https://youtube.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", "10");
  url.searchParams.set("q", query);
  if (regionCode) url.searchParams.set("regionCode", regionCode);
  url.searchParams.set("key", apiKey);

  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`YouTube search failed (${response.status}): ${body}`);
  }

  const body = await response.json();
  if (!Array.isArray(body.items)) {
    throw new Error("YouTube returned an unexpected search response.");
  }

  return body.items
    .filter((item) => typeof item.id?.videoId === "string")
    .map((item) => {
      const videoId = item.id.videoId;
      const snippet = item.snippet ?? {};
      return {
        videoId,
        title: snippet.title ?? "",
        description: snippet.description ?? "",
        channelId: snippet.channelId ?? null,
        channelTitle: snippet.channelTitle ?? null,
        publishedAt: snippet.publishedAt ?? null,
        thumbnailUrl:
          snippet.thumbnails?.high?.url ??
          snippet.thumbnails?.medium?.url ??
          snippet.thumbnails?.default?.url ??
          null,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
        reviewStatus: "unverified_candidate",
      };
    });
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const apiKey = dryRun ? undefined : await loadApiKey();
  if (!dryRun && !apiKey) {
    throw new Error(
      "Add your Google API key to .env.youtube.local. Enable YouTube Data API v3 for its Google Cloud project.",
    );
  }

  const source = await readJson(sourcePath);
  if (!Array.isArray(source?.setlists) || source.setlists.length !== source.total) {
    throw new Error("The setlist dataset is missing or incomplete.");
  }

  const performances = buildPerformances(source.setlists);
  const existing = await readJson(outputPath, null);
  if (
    existing &&
    (existing.searchType !== "song_performance" ||
      existing.source?.totalSongPerformances !== performances.length ||
      existing.youtubeQueryTemplate !== YOUTUBE_SEARCH_QUERY_TEMPLATE)
  ) {
    throw new Error(
      "The existing YouTube candidate file uses a different search format; preserve it and resolve the mismatch before continuing.",
    );
  }

  const state =
    existing ?? {
      schemaVersion: 1,
      searchType: "song_performance",
      youtubeQueryTemplate: YOUTUBE_SEARCH_QUERY_TEMPLATE,
      source: {
        file: "harry-styles-setlists.json",
        totalConcerts: source.total,
        totalSongPerformances: performances.length,
      },
      updatedAt: null,
      searchCallsByPacificDate: {},
      results: [],
    };
  const date = pacificDate(new Date());
  const callsToday = state.searchCallsByPacificDate[date] ?? 0;
  const budgetRemaining = dailySearchLimit - callsToday;
  const runLimit = getRunLimit();

  if (budgetRemaining <= 0) {
    console.log(
      `This collector has used its ${dailySearchLimit}-search daily budget for ${date} (Pacific Time). Progress is saved; resume after the daily quota resets.`,
    );
    return;
  }

  const completedIds = new Set(state.results.map((result) => result.performanceId));
  const pending = performances.filter(
    (performance) => !completedIds.has(performance.performanceId),
  );

  if (dryRun) {
    console.log(
      `Dry run only: ${pending.length} song-performance searches remain; up to ${Math.min(Math.max(0, budgetRemaining), runLimit)} requests are available for ${date} (Pacific Time). No key was read and no API requests were sent.`,
    );
    return;
  }

  const batch = pending.slice(0, Math.min(budgetRemaining, runLimit));

  if (batch.length === 0) {
    console.log(`All ${source.total} concert searches have been completed.`);
    return;
  }

  for (const [index, performance] of batch.entries()) {
    if (index > 0) await delay(550);

    state.searchCallsByPacificDate[date] =
      (state.searchCallsByPacificDate[date] ?? 0) + 1;
    state.updatedAt = new Date().toISOString();
    await saveState(state);

    const videos = await searchVideos(
      apiKey,
      performance.query,
      performance.countryCode,
    );
    const result = {
      ...performance,
      searchedAt: new Date().toISOString(),
      videos,
    };
    state.results.push(result);
    state.updatedAt = new Date().toISOString();
    await saveState(state);
    console.log(
      `Searched ${state.results.length}/${performances.length}: ${result.songName} — ${result.venue || result.city || "unknown location"} (${videos.length} candidates).`,
    );
  }

  const remaining = performances.length - state.results.length;
  if (remaining > 0) {
    console.log(
      `Saved progress. ${remaining} song-performance searches remain; this collector allows up to ${dailySearchLimit} search calls per Pacific day.`,
    );
  } else {
    console.log(`Saved candidates for all ${state.results.length} song performances.`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
