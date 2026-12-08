// One-day birthday surprise. Shows only on Dec 8, 2026 (Eastern time) and does nothing on any other day.
(function(){
 const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
 if (today !== "2026-12-08" && !/[?&]bday=1/.test(location.search)) return;
 const NAME = "Maria", INDIA = "356";

 const css = document.createElement("style");
 css.textContent = `
 .bday{margin:14px 0 4px;padding:16px 20px;border-radius:16px;background:#fbf6e9;color:#2a2117;
  border:3px solid #c9a227;box-shadow:inset 0 0 0 3px #fbf6e9,inset 0 0 0 5px #c9a227;
  display:flex;gap:16px;align-items:center;flex-wrap:wrap}
 .bday .ml{font-size:15px;color:#7a5c12}
 .bday h2{font-size:clamp(22px,3.4vw,32px)}
 .bday button{margin-left:auto;background:#1f6b3a;color:#fff;border:0;border-radius:999px;padding:10px 18px;font:600 15px Figtree,sans-serif;cursor:pointer}
 .bday .em{font-size:30px}
 #map .bdayimg{pointer-events:none}`;
 document.head.appendChild(css);

 const b = document.createElement("div");
 b.className = "bday";
 b.innerHTML = `<span class="em" aria-hidden="true">🌴🎂</span><div><div class="ml" lang="ml">ജന്മദിനാശംസകൾ</div><h2>Happy Birthday, ${NAME}!</h2></div><button type="button">Find her on the map 🌴</button>`;
 const top = document.querySelector("header .top");
 top.parentNode.insertBefore(b, top.nextSibling);

 function paint(){
  const api = window.mapApi, f = api && api.feature(INDIA), gPath = api && api.path(); if (!f || !gPath || document.querySelector("#map .bdayimg")) return;
  let main = f;
  if (f.geometry.type === "MultiPolygon") main = f.geometry.coordinates.map(c => ({type:"Polygon", coordinates:c})).reduce((a,b) => gPath.area(b) > gPath.area(a) ? b : a);
  const d = gPath(f), [[x0,y0],[x1,y1]] = gPath.bounds(main);
  const NS = "http://www.w3.org/2000/svg", map = document.getElementById("map");
  let defs = document.querySelector("#map defs"); if (!defs) { defs = document.createElementNS(NS, "defs"); map.prepend(defs); }
  const cp = document.createElementNS(NS, "clipPath"); cp.id = "bdayClip";
  const cpp = document.createElementNS(NS, "path"); cpp.setAttribute("d", d); cp.appendChild(cpp); defs.appendChild(cp);
  const img = document.createElementNS(NS, "image");
  img.setAttribute("href", "birthday/photo.jpg"); img.setAttribute("class", "bdayimg");
  // Photo is 390x695; her face is centred at about (63%, 29%). Put the face in the middle of India, a bit enlarged.
  const w = (x1 - x0) * 1.1, h = w * 695 / 390, cx = x0 + (x1 - x0) * 0.42, cy = y0 + (y1 - y0) * 0.36;
  img.setAttribute("x", cx - 0.63 * w); img.setAttribute("y", cy - 0.29 * h); img.setAttribute("width", w); img.setAttribute("height", h);
  img.setAttribute("preserveAspectRatio", "none"); img.setAttribute("clip-path", "url(#bdayClip)");
  const india = document.querySelector(`#map path[data-id="${INDIA}"]`);
  india.parentNode.insertBefore(img, india.nextSibling);
 }
 window.onMapReady = paint;
 if (window.mapApi && mapApi.ready()) paint();
 b.querySelector("button").onclick = async () => {
  if (!window.mapApi) return;
  await mapApi.fly(INDIA, "Kerala");
  // Bring the Kerala tab and its spots into view in the panel.
  setTimeout(() => { const t = document.querySelector('#panel .tabs .on'); if (t) { t.scrollIntoView({ block: "start", inline: "center", behavior: "smooth" }); } }, 700);
 };
})();
