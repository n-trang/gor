import"./style-CokltnAC.js";const c=document.querySelector("#app");if(!c)throw new Error("App root element was not found.");c.innerHTML=`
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
`;const o=document.querySelector("#random-concert"),a=document.querySelector("#home-status");async function i(){const t=await fetch("/tpwk/data/harry-styles-setlists.json");if(!t.ok)throw new Error(`Could not load concerts (${t.status}).`);const e=await t.json();if(typeof e!="object"||e===null||!("setlists"in e))throw new Error("The concert data has an unexpected format.");const r=e.setlists;if(!Array.isArray(r))throw new Error("The concert data has an unexpected format.");const s=r.flatMap(n=>typeof n=="object"&&n!==null&&"id"in n&&typeof n.id=="string"&&n.id?[{id:n.id}]:[]);if(s.length===0)throw new Error("No concerts are available to pick.");return s}async function l(){const t=await i();if(!o)throw new Error("Random concert button was not found.");o.disabled=!1,o.textContent="Pick a random concert",o.addEventListener("click",()=>{const e=t[Math.floor(Math.random()*t.length)];if(!e)throw new Error("Could not choose a concert.");o.disabled=!0,o.textContent="Your concert is ready",a&&(a.textContent="Opening your concert…"),window.location.href=`/tpwk/archive.html?concertId=${encodeURIComponent(e.id)}`})}l().catch(t=>{const e=t instanceof Error?t.message:String(t);o&&(o.disabled=!0,o.textContent="Concerts unavailable"),a&&(a.textContent=e)});
