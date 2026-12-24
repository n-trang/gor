import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const configPath = new URL("../archive.config.json", import.meta.url);
const config = JSON.parse(readFileSync(configPath, "utf8"));
const artist = config?.artist;

if (
  typeof artist?.name !== "string" ||
  !artist.name.trim() ||
  typeof artist?.mbid !== "string" ||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    artist.mbid,
  )
) {
  throw new Error(
    "archive.config.json must define artist.name and a valid artist.mbid.",
  );
}

export const archiveConfig = { artist };
export const projectRoot = fileURLToPath(new URL("..", import.meta.url));

export function assertSetlistArtist(dataset) {
  const datasetMbid = dataset?.artist?.mbid;
  if (
    typeof datasetMbid !== "string" ||
    datasetMbid.toLowerCase() !== archiveConfig.artist.mbid.toLowerCase()
  ) {
    throw new Error(
      "The setlist data is for a different artist. Fetch setlists for the artist in archive.config.json first.",
    );
  }
}
