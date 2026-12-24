import { archiveConfig } from "./archive-config.mjs";

export const YOUTUBE_SEARCH_QUERY_TEMPLATE =
  `${archiveConfig.artist.name} {song name} {city name} {year} (Live)`;

export function buildYouTubeSearchQuery(songName, cityName, eventDate) {
  const dateMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(eventDate);
  return [
    archiveConfig.artist.name,
    songName.trim(),
    cityName.trim(),
    dateMatch?.[3] ?? "",
    "(Live)",
  ]
    .filter(Boolean)
    .join(" ");
}
