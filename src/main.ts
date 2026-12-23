import "./style.css";

type JsonRecord = Record<string, unknown>;

type Song = {
  name: string;
  sourceIndex: number;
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

type SearchLinks = {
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

function normalizeSong(value: unknown, sourceIndex: number): Song | null {
  const song = asRecord(value);
  const name = stringValue(song?.name).trim();
  if (!name) return null;

  return {
    name,
    sourceIndex,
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
        .map((rawSong, songIndex) => normalizeSong(rawSong, songIndex))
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
    const id = stringValue(concert?.setlistId);
    if (!id) continue;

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

    links.set(id, { performanceSearches });
  }
  return links;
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

const isArchivePage = window.location.pathname.endsWith("/archive.html");

app.innerHTML = isArchivePage
  ? `
  <header class="topbar">
    <a class="brand" href="./" aria-label="Gorillaz concert archive home">GZ <span>/</span> LIVE</a>
    <a class="archive-back-link" href="./">Concert explorer</a>
  </header>
  <main class="page archive-page">
    <section aria-labelledby="archive-title">
      <header class="archive-heading">
        <p class="eyebrow">Gorillaz live archive</p>
        <h1 id="archive-title">All past concerts</h1>
        <p>Browse the complete setlist.fm concert archive, newest first.</p>
      </header>
      <div class="panel-heading">
        <h2>Concerts</h2>
        <span class="result-count" id="result-count"></span>
      </div>
      <div class="concert-list archive-years" id="concert-list"></div>
    </section>
  </main>
  <footer class="footer">
    <span>Setlist records are sourced from setlist.fm.</span>
    <span>YouTube searches open on YouTube.</span>
  </footer>
`
  : `
  <header class="topbar">
    <a class="brand" href="./" aria-label="Gorillaz concert archive home">GZ <span>/</span> LIVE</a>
  </header>
  <main class="page">
    <section class="workspace" aria-label="Concert archive">
      <section class="browse-panel" aria-label="Choose a concert">
        <div class="picker-title">
          <h2>PICK A YEAR (and you'll go to a random concert)</h2>
          <span>(Or browse the <a class="text-link" href="./archive.html">full archive</a>)</span>
        </div>
        <div class="year-filters" id="year-filters" role="group" aria-label="Filter concerts by year"></div>
        <p id="random-status" class="random-status" role="status" aria-live="polite"></p>
      </section>
      <section class="detail-panel" id="concert-detail" aria-live="polite">
        <p class="loading">Loading concert details…</p>
      </section>
    </section>
  </main>
  <footer class="footer">
    <span>Setlist records are sourced from setlist.fm.</span>
    <span>YouTube searches open on YouTube.</span>
  </footer>
`;

const yearFilters = document.querySelector<HTMLDivElement>("#year-filters");
const concertList = document.querySelector<HTMLDivElement>("#concert-list");
const concertDetail = document.querySelector<HTMLElement>("#concert-detail");
const resultCount = document.querySelector<HTMLSpanElement>("#result-count");
const randomStatus = document.querySelector<HTMLParagraphElement>("#random-status");

let concerts: Concert[] = [];
let searchesByConcert = new Map<string, SearchLinks>();
let selectedId = "";
let selectedYear = "all";
let apiTotal = 0;

function getFilteredConcerts(): Concert[] {
  return concerts.filter((concert) => {
    const matchesYear =
      selectedYear === "all" || concert.eventDate.endsWith(`-${selectedYear}`);
    return matchesYear;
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

  for (const [index, option] of options.entries()) {
    const button = element("button", "year-chip");
    button.type = "button";
    button.dataset.year = option.year;
    button.style.animationDelay = `${Math.min(index * 24, 312)}ms`;
    button.setAttribute("aria-pressed", String(selectedYear === option.year));
    button.append(
      element("span", "year-value", option.year === "all" ? "All" : option.year),
      element("small", "year-count", String(option.count)),
    );
    button.addEventListener("click", () => {
      selectedYear = option.year;
      pickRandomConcert();
    });
    yearFilters.append(button);
  }
}

function createConcertRow(concert: Concert) {
  const row = element("a", "concert-row");
  row.href = `./?concertId=${encodeURIComponent(concert.id)}`;
  row.setAttribute("role", "listitem");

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
  row.append(date, venue, location, meta);
  return row;
}

function renderList(filtered: Concert[]) {
  if (resultCount) {
    resultCount.textContent = `${filtered.length} ${isArchivePage ? "shown" : "available"}`;
  }
  if (!concertList) return;
  concertList.replaceChildren();

  if (filtered.length === 0) {
    concertList.append(element("p", "empty-message", "No concerts match this search."));
    return;
  }

  if (!isArchivePage) {
    concertList.append(...filtered.map(createConcertRow));
    return;
  }

  const concertsByYear = new Map<string, Concert[]>();
  for (const concert of filtered) {
    const year = /-(\d{4})$/.exec(concert.eventDate)?.[1] ?? "Unknown year";
    const yearConcerts = concertsByYear.get(year) ?? [];
    yearConcerts.push(concert);
    concertsByYear.set(year, yearConcerts);
  }

  for (const [year, yearConcerts] of concertsByYear) {
    const section = element("section", "archive-year-group");
    const heading = element("h2", "archive-year-heading", year);
    heading.id = `archive-year-${year.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    heading.append(
      element(
        "span",
        "archive-year-count",
        `${yearConcerts.length} ${yearConcerts.length === 1 ? "concert" : "concerts"}`,
      ),
    );
    section.setAttribute("aria-labelledby", heading.id);

    const yearList = element("div", "archive-year-list");
    yearList.setAttribute("role", "list");
    yearList.setAttribute("aria-label", `${year} concerts`);
    yearList.append(...yearConcerts.map(createConcertRow));
    section.append(heading, yearList);
    concertList.append(section);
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
      const youtubeSearch = searchLinks?.performanceSearches.get(
        `${setIndex}:${song.sourceIndex}`,
      );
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

function renderDetail(concert: Concert | undefined) {
  if (!concertDetail) return;
  concertDetail.replaceChildren();

  if (!concert) {
    concertDetail.append(element("p", "empty-message", "Choose a concert to inspect its setlist."));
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
  );
}

function render() {
  const filtered = getFilteredConcerts();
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
  const [rawDataset, rawDiscovery] = await Promise.all([
    fetchJson(`${import.meta.env.BASE_URL}data/gorillaz-setlists.json`),
    fetchJson(`${import.meta.env.BASE_URL}data/gorillaz-media-discovery.json`),
  ]);
  const dataset = validateSetlistData(rawDataset);
  concerts = dataset.concerts;
  apiTotal = dataset.total;
  searchesByConcert = parseDiscovery(rawDiscovery);

  if (concerts.length !== apiTotal) {
    throw new Error(`Loaded ${concerts.length} setlists, but the API dataset reports ${apiTotal}.`);
  }

  selectedId =
    new URLSearchParams(window.location.search).get("concertId") ??
    concerts[0]?.id ??
    "";
  renderYearFilters();
  render();
}

main().catch(renderError);
