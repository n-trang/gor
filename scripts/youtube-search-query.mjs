export const YOUTUBE_SEARCH_QUERY_TEMPLATE =
  "Harry Styles {song name} {city name} {year}";

export function buildYouTubeSearchQuery(songName, cityName, eventDate) {
  const dateMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(eventDate);
  return [
    "Harry Styles",
    songName.trim(),
    cityName.trim(),
    dateMatch?.[3] ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}
