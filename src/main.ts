import "./style.css";

type JsonRecord = Record<string, unknown>;

type Song = {
  name: string;
  info: string;
  tape: boolean;
  cover: string;
  with: string;
};

type SongSet = {
  name: string;
  encore: number | null;
  songs: Song[];
};

type Concert = {
  id: string;
  versionId: string;
  eventDate: string;
  url: string;
  tour: string;
  venue: string;
  city: string;
  state: string;
  country: string;
  sets: SongSet[];
};

type MediaLink = {
  title: string;
  type: string;
  url: string;
  platform: string;
};

type MediaRecord = {
  media: MediaLink[];
  photoGalleries: MediaLink[];
};

type SearchLinks = {
  photos: string;
  performanceSearches: Map<string, string>;
};

function asRecord(value: unknown): JsonRecord | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizeSong(value: unknown): Song | null {
  const song = asRecord(value);
  const name = stringValue(song?.name).trim();
  if (!name) return null;

  return {
    name,
    info: stringValue(song?.info),
    tape: song?.tape === true,
    cover: stringValue(asRecord(song?.cover)?.name),
    with: stringValue(asRecord(song?.with)?.name),
  };
}

function normalizeConcert(value: unknown, index: number): Concert {
  const concert = asRecord(value);
  const id = stringValue(concert?.id);
  if (!concert || !id) {
    throw new Error(`Setlist record ${index + 1} has no concert ID.`);
  }

  const venue = asRecord(concert.venue);
  const city = asRecord(venue?.city);
  const country = asRecord(city?.country);
  const setsObject = asRecord(concert.sets);
  const rawSets = Array.isArray(setsObject?.set) ? setsObject.set : [];
  const sets = rawSets.map((rawSet, setIndex) => {
    const set = asRecord(rawSet);
    const rawSongs = Array.isArray(set?.song) ? set.song : [];
    return {
      name: stringValue(set?.name) || `Set ${setIndex + 1}`,
      encore:
        typeof set?.encore === "number" && Number.isInteger(set.encore)
          ? set.encore
          : null,
      songs: rawSongs
        .map(normalizeSong)
        .filter((song): song is Song => song !== null),
    };
  });

  return {
    id,
    versionId: stringValue(concert.versionId),
    eventDate: stringValue(concert.eventDate),
    url: stringValue(concert.url),
    tour: stringValue(asRecord(concert.tour)?.name),
    venue: stringValue(venue?.name),
    city: stringValue(city?.name),
    state: stringValue(city?.state),
    country: stringValue(country?.name),
    sets,
  };
}

function safeExternalUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function formatDate(value: string): string {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return value || "Date not listed";
  const [, day, month, year] = match;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
}

function dateSortKey(value: string): number {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return 0;
  const [, day, month, year] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function externalLink(label: string, value: string, className = "text-link") {
  const href = safeExternalUrl(value);
  if (!href) return null;

  const link = element("a", className, label);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Could not load ${path} (${response.status}).`);
  }
  const data: unknown = await response.json();
  return data;
}

function parseDiscovery(value: unknown): Map<string, SearchLinks> {
  const root = asRecord(value);
  if (!Array.isArray(root?.concerts)) {
    throw new Error("The media discovery data has an unexpected format.");
  }

  const links = new Map<string, SearchLinks>();
  for (const raw of root.concerts) {
    const concert = asRecord(raw);
    const searches = asRecord(concert?.searches);
    const id = stringValue(concert?.setlistId);
    if (!id || !searches) continue;

    const performanceSearches = new Map<string, string>();
    if (Array.isArray(concert?.performanceSearches)) {
      for (const rawPerformance of concert.performanceSearches) {
        const performance = asRecord(rawPerformance);
        const setIndex = performance?.setIndex;
        const songIndex = performance?.songIndex;
        const url = stringValue(performance?.youtubeUrl);
        if (
          typeof setIndex === "number" &&
          Number.isInteger(setIndex) &&
          typeof songIndex === "number" &&
          Number.isInteger(songIndex) &&
          safeExternalUrl(url)
        ) {
          performanceSearches.set(`${setIndex}:${songIndex}`, url);
        }
      }
    }

    links.set(id, {
      photos: stringValue(searches.photos),
      performanceSearches,
    });
  }
  return links;
}

function parseMediaCatalog(value: unknown): Map<string, MediaRecord> {
  const root = asRecord(value);
  if (!Array.isArray(root?.concerts)) {
    throw new Error("The curated media data has an unexpected format.");
  }

  const records = new Map<string, MediaRecord>();
  for (const raw of root.concerts) {
    const concert = asRecord(raw);
    const id = stringValue(concert?.setlistId);
    if (!concert || !id) continue;

    const parseLinks = (value: unknown): MediaLink[] =>
      Array.isArray(value)
        ? value.flatMap((item) => {
            const link = asRecord(item);
            const url = safeExternalUrl(stringValue(link?.url));
            if (!link || !url) return [];
            return [
              {
                title: stringValue(link.title) || "Untitled media",
                type: stringValue(link.type) || "unverified",
                url,
                platform: stringValue(link.platform),
              },
            ];
          })
        : [];

    records.set(id, {
      media: parseLinks(concert.media),
      photoGalleries: parseLinks(concert.photoGalleries),
    });
  }
  return records;
}

function validateSetlistData(value: unknown) {
  const root = asRecord(value);
  if (
    !root ||
    !Array.isArray(root.setlists) ||
    typeof root.total !== "number" ||
    typeof root.fetchedAt !== "string"
  ) {
    throw new Error("The setlist data has an unexpected format.");
  }

  const concerts = root.setlists.map(normalizeConcert).sort((a, b) => {
    return dateSortKey(b.eventDate) - dateSortKey(a.eventDate);
  });
  const unnamedSongEntries = root.setlists.reduce((total, rawConcert) => {
    const rawSets = asRecord(asRecord(rawConcert)?.sets);
    const sets = Array.isArray(rawSets?.set) ? rawSets.set : [];
    return (
      total +
      sets.reduce((setTotal, rawSet) => {
        const rawSongs = asRecord(rawSet);
        const songs = Array.isArray(rawSongs?.song) ? rawSongs.song : [];
        return (
          setTotal +
          songs.filter((rawSong) => {
            const song = asRecord(rawSong);
            return (
              song?.tape !== true &&
              !stringValue(song?.name).trim()
            );
          }).length
        );
      }, 0)
    );
  }, 0);
  return {
    concerts,
    total: root.total,
    fetchedAt: root.fetchedAt,
    unnamedSongEntries,
  };
}

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root element was not found.");

app.innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="Harry Styles concert archive home">HS <span>/</span> LIVE</a>
    <span class="topbar-note">DATA PROOF OF CONCEPT</span>
  </header>
  <main class="page">
    <section class="intro">
      <div>
        <p class="eyebrow">A fan-made concert archive</p>
        <h1>Harry Styles <em>live</em></h1>
        <p class="intro-copy">Search every imported show, inspect setlists, and follow media back to its source.</p>
      </div>
      <div class="archive-total" id="archive-total">Loading…</div>
    </section>

    <section class="data-check" aria-labelledby="data-check-title">
      <div class="section-label">
        <h2 id="data-check-title">Data check</h2>
        <span id="fetched-at"></span>
      </div>
      <div class="checks" id="data-checks"></div>
    </section>

    <section class="workspace" aria-label="Concert archive">
      <aside class="browse-panel">
        <div class="panel-heading">
          <div>
            <p class="eyebrow">Browse shows</p>
            <h2>Concerts</h2>
          </div>
          <span class="result-count" id="result-count"></span>
        </div>
        <label class="search-label" for="concert-search">Search venue, city, tour, or song</label>
        <input id="concert-search" type="search" placeholder="Try “Sydney” or “Aperture”" autocomplete="off" />
        <p class="year-label">Filter concerts by year</p>
        <div class="year-filters" id="year-filters" role="group" aria-label="Filter concerts by year"></div>
        <div class="random-control">
          <button id="random-concert" class="button button-secondary" type="button">
            Pick a random concert
          </button>
          <span>Chooses from the current results.</span>
        </div>
        <p id="random-status" class="random-status" role="status" aria-live="polite"></p>
        <div class="concert-list" id="concert-list" role="list"></div>
      </aside>
      <section class="detail-panel" id="concert-detail" aria-live="polite">
        <p class="loading">Loading concert details…</p>
      </section>
    </section>
  </main>
  <footer class="footer">
    <span>Setlist records are sourced from setlist.fm.</span>
    <span>Videos and photos remain on their original platforms.</span>
  </footer>
`;

const searchInput = document.querySelector<HTMLInputElement>("#concert-search");
const yearFilters = document.querySelector<HTMLDivElement>("#year-filters");
const concertList = document.querySelector<HTMLDivElement>("#concert-list");
const concertDetail = document.querySelector<HTMLElement>("#concert-detail");
const resultCount = document.querySelector<HTMLSpanElement>("#result-count");
const randomButton = document.querySelector<HTMLButtonElement>("#random-concert");
const randomStatus = document.querySelector<HTMLParagraphElement>("#random-status");
const archiveTotal = document.querySelector<HTMLDivElement>("#archive-total");
const dataChecks = document.querySelector<HTMLDivElement>("#data-checks");
const fetchedAt = document.querySelector<HTMLSpanElement>("#fetched-at");

let concerts: Concert[] = [];
let mediaByConcert = new Map<string, MediaRecord>();
let searchesByConcert = new Map<string, SearchLinks>();
let selectedId = "";
let selectedYear = "all";
let apiTotal = 0;

function getFilteredConcerts(): Concert[] {
  const query = searchInput?.value.trim().toLowerCase() ?? "";
  return concerts.filter((concert) => {
    const fields = [
      concert.eventDate,
      concert.venue,
      concert.city,
      concert.state,
      concert.country,
      concert.tour,
      ...concert.sets.flatMap((set) => [
        set.name,
        ...set.songs.map((song) => song.name),
      ]),
    ];
    const matchesQuery = fields.join(" ").toLowerCase().includes(query);
    const matchesYear =
      selectedYear === "all" || concert.eventDate.endsWith(`-${selectedYear}`);
    return matchesQuery && matchesYear;
  });
}

function renderYearFilters() {
  if (!yearFilters) return;

  const counts = new Map<string, number>();
  for (const concert of concerts) {
    const year = concert.eventDate.slice(-4);
    if (/^\d{4}$/.test(year)) counts.set(year, (counts.get(year) ?? 0) + 1);
  }

  yearFilters.replaceChildren();
  const options = [
    { year: "all", count: concerts.length },
    ...[...counts.entries()]
      .sort(([yearA], [yearB]) => Number(yearB) - Number(yearA))
      .map(([year, count]) => ({ year, count })),
  ];

  for (const option of options) {
    const button = element("button", "year-chip");
    button.type = "button";
    button.dataset.year = option.year;
    button.setAttribute("aria-pressed", String(selectedYear === option.year));
    button.append(
      element("span", "year-value", option.year === "all" ? "All" : option.year),
      element("small", "year-count", String(option.count)),
    );
    button.addEventListener("click", () => {
      selectedYear = option.year;
      if (randomStatus) randomStatus.textContent = "";
      render();
    });
    yearFilters.append(button);
  }
}

function renderList(filtered: Concert[]) {
  if (!concertList || !resultCount) return;
  concertList.replaceChildren();
  resultCount.textContent = `${filtered.length} shown`;

  if (filtered.length === 0) {
    concertList.append(element("p", "empty-message", "No concerts match this search."));
    return;
  }

  for (const concert of filtered) {
    const button = element("button", "concert-row");
    button.type = "button";
    button.setAttribute("role", "listitem");
    button.setAttribute("aria-pressed", String(concert.id === selectedId));
    button.addEventListener("click", () => {
      selectedId = concert.id;
      render();
    });

    const date = element("span", "row-date", formatDate(concert.eventDate));
    const venue = element("strong", "row-venue", concert.venue || "Venue not listed");
    const location = element(
      "span",
      "row-location",
      [concert.city, concert.country].filter(Boolean).join(", ") || "Location not listed",
    );
    const meta = element(
      "span",
      "row-meta",
      [concert.tour, `${concert.sets.reduce((sum, set) => sum + set.songs.length, 0)} songs`]
        .filter(Boolean)
        .join(" · "),
    );
    button.append(date, venue, location, meta);
    concertList.append(button);
  }
}

function renderSetlist(concert: Concert, searchLinks: SearchLinks | undefined) {
  const section = element("section", "setlist-section");
  const heading = element("div", "section-label");
  heading.append(
    element("h3", "", "Setlist"),
    element(
      "span",
      "song-total",
      `${concert.sets.reduce((sum, set) => sum + set.songs.length, 0)} songs`,
    ),
  );
  section.append(heading);

  if (concert.sets.length === 0) {
    section.append(element("p", "empty-message", "No setlist is available for this concert."));
    return section;
  }

  concert.sets.forEach((set, setIndex) => {
    const group = element("section", "song-set");
    const setTitle = set.encore
      ? `Encore ${set.encore}`
      : set.name || `Set ${setIndex + 1}`;
    group.append(element("h4", "set-title", setTitle));

    const list = element("ol", "song-list");
    set.songs.forEach((song, songIndex) => {
      const item = element("li", "song-row");
      item.append(element("span", "song-number", String(songIndex + 1).padStart(2, "0")));

      const songDetails = element("div", "song-details");
      const songHeading = element("div", "song-heading");
      songHeading.append(element("span", "song-name", song.name));
      if (song.tape) {
        songHeading.append(element("span", "song-tag", "Tape; no live search"));
      }
      if (song.cover) songHeading.append(element("span", "song-tag", `Cover: ${song.cover}`));
      if (song.with) songHeading.append(element("span", "song-tag", `With: ${song.with}`));
      const youtubeSearch = searchLinks?.performanceSearches.get(`${setIndex}:${songIndex}`);
      if (youtubeSearch) {
        const searchLink = externalLink("YouTube ↗", youtubeSearch, "song-search-link");
        if (searchLink) songHeading.append(searchLink);
      }
      songDetails.append(songHeading);
      if (song.info) songDetails.append(element("small", "song-note", song.info));
      item.append(songDetails);
      list.append(item);
    });
    group.append(list);
    section.append(group);
  });
  return section;
}

function renderMedia(concert: Concert) {
  const section = element("section", "media-section");
  const title = element("div", "section-label");
  title.append(element("h3", "", "Media links"));
  section.append(title);

  const searchLinks = searchesByConcert.get(concert.id);
  const searchActions = element("div", "search-actions");
  const photoSearch = searchLinks
    ? externalLink("Search photos ↗", searchLinks.photos, "button button-secondary")
    : null;
  if (photoSearch) searchActions.append(photoSearch);
  if (searchActions.childElementCount > 0) section.append(searchActions);
  if (searchLinks?.performanceSearches.size) {
    section.append(
      element(
        "p",
        "media-note",
        "YouTube searches are attached to each song in the setlist above.",
      ),
    );
  }

  const mediaRecord = mediaByConcert.get(concert.id);
  const videos = mediaRecord?.media ?? [];
  const galleries = mediaRecord?.photoGalleries ?? [];

  if (videos.length === 0 && galleries.length === 0) {
    section.append(element("p", "empty-message", "No direct media links are curated for this show yet."));
    return section;
  }

  const links = element("ul", "media-list");
  for (const media of [...videos, ...galleries]) {
    const item = element("li", "media-item");
    const details = element("div", "media-item-details");
    details.append(
      element("strong", "media-title", media.title),
      element("span", "media-meta", `${media.platform} · ${media.type.replaceAll("_", " ")}`),
    );
    item.append(details);
    const link = externalLink("Open source ↗", media.url);
    if (link) item.append(link);
    links.append(item);
  }
  section.append(links);
  section.append(
    element(
      "p",
      "media-note",
      "Links open the original platform. Recordings are not downloaded or hosted here.",
    ),
  );
  return section;
}

function renderDetail(concert: Concert | undefined) {
  if (!concertDetail) return;
  concertDetail.replaceChildren();

  if (!concert) {
    concertDetail.append(element("p", "empty-message", "Choose a concert to inspect its setlist and media links."));
    return;
  }

  const header = element("header", "detail-header");
  header.append(
    element("p", "eyebrow", [concert.tour, formatDate(concert.eventDate)].filter(Boolean).join(" · ")),
    element("h2", "", concert.venue || "Venue not listed"),
    element(
      "p",
      "detail-location",
      [concert.city, concert.state, concert.country].filter(Boolean).join(", "),
    ),
  );

  const sourceRow = element("div", "source-row");
  const source = externalLink("Setlist.fm source ↗", concert.url);
  if (source) sourceRow.append(source);
  sourceRow.append(
    element(
      "span",
      "record-id",
      `ID ${concert.id}${concert.versionId ? ` · Version ${concert.versionId}` : ""}`,
    ),
  );
  header.append(sourceRow);
  concertDetail.append(
    header,
    renderSetlist(concert, searchesByConcert.get(concert.id)),
    renderMedia(concert),
  );
}

function render() {
  const filtered = getFilteredConcerts();
  if (randomButton) randomButton.disabled = filtered.length === 0;
  yearFilters?.querySelectorAll<HTMLButtonElement>(".year-chip").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.year === selectedYear));
  });
  if (!filtered.some((concert) => concert.id === selectedId)) {
    selectedId = filtered[0]?.id ?? "";
  }
  renderList(filtered);
  renderDetail(filtered.find((concert) => concert.id === selectedId));
}

function pickRandomConcert() {
  const candidates = getFilteredConcerts();
  if (candidates.length === 0) return;

  const concert = candidates[Math.floor(Math.random() * candidates.length)];
  if (!concert) return;
  selectedId = concert.id;
  if (randomStatus) {
    randomStatus.textContent = `Random pick: ${formatDate(concert.eventDate)} — ${concert.venue || "venue not listed"}.`;
  }
  render();
  concertDetail?.scrollIntoView({ block: "start" });
}

function renderDataChecks(fetchedAtValue: string, unnamedSongEntries: number) {
  if (!dataChecks || !fetchedAt) return;
  const uniqueIds = new Set(concerts.map((concert) => concert.id)).size;
  const missingDates = concerts.filter((concert) => !concert.eventDate).length;
  const missingVenueOrCity = concerts.filter((concert) => !concert.venue || !concert.city).length;
  const emptySetlists = concerts.filter(
    (concert) => concert.sets.reduce((sum, set) => sum + set.songs.length, 0) === 0,
  ).length;

  dataChecks.replaceChildren();
  const checks = [
    `${concerts.length} loaded / ${apiTotal} reported`,
    `${uniqueIds} unique concert IDs`,
    `${missingDates} missing dates`,
    `${missingVenueOrCity} missing venue or city`,
    `${emptySetlists} empty setlists`,
    `${unnamedSongEntries} unnamed song entries`,
  ];
  for (const check of checks) {
    dataChecks.append(element("span", "check-chip", check));
  }

  const date = new Date(fetchedAtValue);
  fetchedAt.textContent = Number.isNaN(date.getTime())
    ? "Fetch date unavailable"
    : `Fetched ${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date)}`;
}

function renderError(error: unknown) {
  if (!app) return;
  const message = error instanceof Error ? error.message : String(error);
  app.replaceChildren();
  const errorPanel = element("main", "error-panel");
  errorPanel.append(
    element("h1", "", "Archive data could not be loaded"),
    element("p", "", message),
    element("p", "", "Restart the dev server to restage the latest data files."),
  );
  app.append(errorPanel);
}

async function main() {
  const [rawDataset, rawDiscovery, rawMedia] = await Promise.all([
    fetchJson(`${import.meta.env.BASE_URL}data/harry-styles-setlists.json`),
    fetchJson(`${import.meta.env.BASE_URL}data/harry-styles-media-discovery.json`),
    fetchJson(`${import.meta.env.BASE_URL}data/harry-styles-media.json`),
  ]);
  const dataset = validateSetlistData(rawDataset);
  concerts = dataset.concerts;
  apiTotal = dataset.total;
  searchesByConcert = parseDiscovery(rawDiscovery);
  mediaByConcert = parseMediaCatalog(rawMedia);

  if (concerts.length !== apiTotal) {
    throw new Error(`Loaded ${concerts.length} setlists, but the API dataset reports ${apiTotal}.`);
  }

  selectedId = concerts[0]?.id ?? "";
  if (archiveTotal) archiveTotal.textContent = `${concerts.length} shows`;
  renderYearFilters();
  renderDataChecks(dataset.fetchedAt, dataset.unnamedSongEntries);
  searchInput?.addEventListener("input", render);
  randomButton?.addEventListener("click", pickRandomConcert);
  render();
}

main().catch(renderError);
