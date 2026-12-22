export const YOUTUBE_SEARCH_QUERY_TEMPLATE =
  "harry styles live {song name} {city name} {stadium name} {date}";

export function formatSetlistDate(value) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return value;

  const [, day, month, year] = match;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
}

export function buildYouTubeSearchQuery(songName, venueName, cityName, eventDate) {
  return [
    "harry styles live",
    songName.trim(),
    cityName.trim(),
    venueName.trim(),
    formatSetlistDate(eventDate),
  ]
    .filter(Boolean)
    .join(" ");
}
