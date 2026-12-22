import "./style.css";

type ConcertReference = {
  id: string;
};

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root element was not found.");

app.innerHTML = `
  <header class="topbar home-topbar">
    <a class="brand" href="./" aria-label="Harry Styles concert picker home">HS <span>/</span> LIVE</a>
    <a class="topbar-note home-archive-link" href="archive.html">Browse archive</a>
  </header>
  <main class="home-main">
    <button id="random-concert" class="home-pick-button" type="button" disabled>
      Loading concerts…
    </button>
    <p id="home-status" class="home-status" role="status" aria-live="polite"></p>
  </main>
`;

const randomButton =
  document.querySelector<HTMLButtonElement>("#random-concert");
const status = document.querySelector<HTMLParagraphElement>("#home-status");

async function loadConcerts(): Promise<ConcertReference[]> {
  const response = await fetch(
    `${import.meta.env.BASE_URL}data/harry-styles-setlists.json`,
  );
  if (!response.ok) {
    throw new Error(`Could not load concerts (${response.status}).`);
  }

  const data: unknown = await response.json();
  if (typeof data !== "object" || data === null || !("setlists" in data)) {
    throw new Error("The concert data has an unexpected format.");
  }

  const records = (data as { setlists: unknown }).setlists;
  if (!Array.isArray(records)) {
    throw new Error("The concert data has an unexpected format.");
  }

  const concerts = records.flatMap((record): ConcertReference[] => {
    if (
      typeof record === "object" &&
      record !== null &&
      "id" in record &&
      typeof record.id === "string" &&
      record.id
    ) {
      return [{ id: record.id }];
    }
    return [];
  });

  if (concerts.length === 0) {
    throw new Error("No concerts are available to pick.");
  }
  return concerts;
}

async function main() {
  const concerts = await loadConcerts();
  if (!randomButton) throw new Error("Random concert button was not found.");

  randomButton.disabled = false;
  randomButton.textContent = "Pick a random concert";
  randomButton.addEventListener("click", () => {
    const concert = concerts[Math.floor(Math.random() * concerts.length)];
    if (!concert) throw new Error("Could not choose a concert.");
    randomButton.disabled = true;
    randomButton.textContent = "Your concert is ready";
    if (status) status.textContent = "Opening your concert…";
    window.location.href = `${import.meta.env.BASE_URL}archive.html?concertId=${encodeURIComponent(concert.id)}`;
  });
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  if (randomButton) {
    randomButton.disabled = true;
    randomButton.textContent = "Concerts unavailable";
  }
  if (status) status.textContent = message;
});
