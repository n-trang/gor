import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const artist = {
  name: "Harry Styles",
  mbid: "7eb1ce54-a355-41f9-8d68-e018b096d427",
};
const endpoint = `https://api.setlist.fm/rest/1.0/artist/${artist.mbid}/setlists`;
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = resolve(projectRoot, ".env.local");
const outputPath = resolve(
  projectRoot,
  "data/harry-styles-setlists.json",
);

const delay = (milliseconds) =>
  new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));

async function loadApiKey() {
  const environmentKey = process.env.SETLISTFM_API_KEY?.trim();
  if (environmentKey) return environmentKey;

  let contents;
  try {
    contents = await readFile(envPath, "utf8");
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
    .find((line) => line.startsWith("SETLISTFM_API_KEY="));

  if (!entry) return undefined;

  let key = entry.slice("SETLISTFM_API_KEY=".length).trim();
  if (
    key.length >= 2 &&
    ((key.startsWith('"') && key.endsWith('"')) ||
      (key.startsWith("'") && key.endsWith("'")))
  ) {
    key = key.slice(1, -1);
  }
  return key || undefined;
}

async function fetchPage(page, apiKey) {
  const url = new URL(endpoint);
  url.searchParams.set("p", String(page));

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "x-api-key": apiKey,
      },
    });

    if (response.ok) {
      const body = await response.json();
      if (
        typeof body !== "object" ||
        body === null ||
        !Number.isInteger(body.total) ||
        !Number.isInteger(body.itemsPerPage) ||
        !Array.isArray(body.setlist)
      ) {
        throw new Error(`Unexpected setlist.fm response on page ${page}.`);
      }
      return body;
    }

    const responseText = await response.text();
    const canRetry =
      attempt < 3 && (response.status === 429 || response.status >= 500);

    if (!canRetry) {
      throw new Error(
        `setlist.fm request failed on page ${page} (${response.status}): ${responseText}`,
      );
    }

    const retryAfter = Number(response.headers.get("retry-after"));
    await delay(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1500);
  }

  throw new Error(`setlist.fm request failed on page ${page} after retries.`);
}

async function main() {
  const apiKey = await loadApiKey();
  if (!apiKey) {
    throw new Error(
      "Add your setlist.fm API key to .env.local or set SETLISTFM_API_KEY in the environment.",
    );
  }

  const firstPage = await fetchPage(1, apiKey);
  if (firstPage.itemsPerPage < 1) {
    throw new Error("setlist.fm returned an invalid itemsPerPage value.");
  }

  const pageCount = Math.ceil(firstPage.total / firstPage.itemsPerPage);
  const setlists = [...firstPage.setlist];

  for (let page = 2; page <= pageCount; page += 1) {
    await delay(550);
    const result = await fetchPage(page, apiKey);
    setlists.push(...result.setlist);
    console.log(`Fetched page ${page} of ${pageCount}.`);
  }

  if (setlists.length !== firstPage.total) {
    throw new Error(
      `Incomplete result: API reported ${firstPage.total} setlists, but ${setlists.length} were fetched. No dataset was written.`,
    );
  }

  const dataset = {
    schemaVersion: 1,
    artist,
    source: {
      name: "setlist.fm API",
      endpoint,
      termsUrl: "https://www.setlist.fm/help/api-terms",
    },
    fetchedAt: new Date().toISOString(),
    total: firstPage.total,
    itemsPerPage: firstPage.itemsPerPage,
    setlists,
  };
  const temporaryPath = `${outputPath}.tmp`;

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(temporaryPath, `${JSON.stringify(dataset, null, 2)}\n`, "utf8");
  await rename(temporaryPath, outputPath);
  console.log(`Saved ${setlists.length} setlists to ${outputPath}.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
