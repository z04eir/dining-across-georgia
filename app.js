{
const S = window.SITE || {};
const OWNER_NAME = S.OWNER_NAME || "Zoheir";
const C = window.CUISINE || [];
const byId = Object.fromEntries(C.map(c => [c.id, c]));
const ZN = {cobb:"Cobb",buhi:"Buford Hwy",gwinnett:"Gwinnett",dekalb:"DeKalb",itp:"In town",north:"North metro",south:"South metro",athens:"Athens"};
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const slug = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const allSpots = c => [...c.spots, ...(c.regions||[]).flatMap(r => r.spots), ...(c.yours||[])];
C.forEach(c => allSpots(c).forEach(s => s.key = c.id + "-" + slug(s.n)));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const $ = id => document.getElementById(id);
const fmtDate = d => { if (!d) return ""; const t = new Date(d + "T12:00:00"); return isNaN(t) ? d : t.toLocaleDateString(undefined, {month:"short", day:"numeric", year:"numeric"}); };

/* ---------- state ---------- */
const sb = (S.SUPABASE_URL && S.SUPABASE_ANON_KEY && window.supabase) ? window.supabase.createClient(S.SUPABASE_URL, S.SUPABASE_ANON_KEY) : null;
let me = null, myEmail = "", ownerId = null;
let blog = {};      // spot_key -> Zoheir's visit (public)
let mineV = {};     // spot_key -> signed-in friend's visit (private)
let view = "blog";  // whose map and passport: "blog" or "mine"
const signed = {};  // private photo path -> signed url
const isOwner = () => !!me && me === ownerId;
const isFriend = () => !!me && !isOwner();
const shown = () => view === "mine" && isFriend() ? mineV : blog;   // whose visits colour the map
const myOwn = () => isOwner() ? blog : mineV;                        // visits the signed-in person can edit
const beenSpot = s => !!shown()[s.key];
const halalOnly = () => $("halal")?.checked;
const hasHalal = cid => byId[cid] && allSpots(byId[cid]).some(s => s.h);
const triedCountry = cid => !!byId[cid] && allSpots(byId[cid]).some(beenSpot);
const who = () => view === "mine" && isFriend() ? "you" : OWNER_NAME;

function photoUrl(path, owner){
 if (!sb || !path) return "";
 if (path.startsWith("migrated/")) return path;   // photos moved from the old map, served with the site
 if (owner) return sb.storage.from("blog").getPublicUrl(path).data.publicUrl;
 return signed[path] || "";
}
const img = (path, owner) => { const u = photoUrl(path, owner); return u ? `<img src="${esc(u)}" alt="Visit photo" loading="lazy" data-full="${esc(u)}">` : ""; };

/* ---------- account bar ---------- */
function renderAcct(){
 const a = $("acct");
 if (!sb) { a.innerHTML = `<span>Sign-in isn't set up yet.</span>`; return; }
 if (!me) { a.innerHTML = `<button type="button" id="signIn">Sign in to log your own visits</button>`; return; }
 const seg = isFriend() ? `<div class="seg" role="group" aria-label="Whose map"><button type="button" data-view="blog" class="${view==="blog"?"on":""}" aria-pressed="${view==="blog"}">${esc(OWNER_NAME)}'s map</button><button type="button" data-view="mine" class="${view==="mine"?"on":""}" aria-pressed="${view==="mine"}">My map</button></div>` : "";
 a.innerHTML = `${seg}<span>${esc(isOwner() ? `Signed in as ${OWNER_NAME} (owner)` : myEmail)}</span><button type="button" id="signOut">Sign out</button>`;
}
$("acct").addEventListener("click", async e => {
 if (e.target.closest("#signIn")) return openAuth();
 if (e.target.closest("#signOut")) { await sb.auth.signOut(); return; }
 const v = e.target.closest("[data-view]"); if (v) { view = v.dataset.view; refresh(); }
});

function renderLabels(){
 const mine = view === "mine" && isFriend();
 $("legGreen").textContent = mine ? "You've eaten here" : `${OWNER_NAME} has eaten here`;
 $("hideLbl").textContent = mine ? "Hide countries I've tried" : `Hide countries ${OWNER_NAME} has tried`;
 $("pTitle").textContent = mine ? "My food passport" : `${OWNER_NAME}'s food passport`;
 $("pnote").textContent = mine ? "Every place you've logged, newest first. Only you can see these." : `Every place ${OWNER_NAME} has reviewed, newest first.`;
}

/* ---------- list ---------- */
function renderList(){
 const q = $("q").value.trim().toLowerCase(), z = $("zone").value, hide = $("untried").checked, hal = halalOnly();
 const regs = {};
 C.forEach(c => {
  if (hal && !allSpots(c).some(s => s.h && (!z || s.z === z))) return;
  if (hide && triedCountry(c.id)) return;
  if (z && !allSpots(c).some(s => s.z === z)) return;
  if (q && ![c.c, ...c.dishes.map(d=>d[0]), ...allSpots(c).map(s=>s.n+" "+s.d+" "+s.a), ...(c.regions||[]).map(r=>r.r)].join(" ").toLowerCase().includes(q)) return;
  (regs[c.reg] ||= []).push(c);
 });
 const order = ["Americas","Caribbean","Africa","Middle East","Europe","Central Asia","South Asia","Southeast Asia","East Asia","Oceania"];
 const html = order.filter(r => regs[r]).map(r => `<div class="reg">${r}</div><div class="grid">` + regs[r].sort((a,b)=>a.c.localeCompare(b.c)).map(c => {
   const n = new Set(allSpots(c).filter(s => (!z || s.z === z) && (!hal || s.h)).map(s => s.key)).size, rg = (c.regions||[]).length;
   return `<button class="cc ${triedCountry(c.id)?"tried":""}" data-c="${c.id}">${window.FLAG&&FLAG[c.id]?`<img class="flag" src="flags/${FLAG[c.id]}.svg" alt="" loading="lazy">`:""}<div class="cct"><b>${esc(c.c)}</b><span>${n}${hal?" halal":""} spot${n>1?"s":""}${rg&&!hal?` · ${rg} regional styles`:""} · ${esc(c.dishes[0][0])}</span></div></button>`;
 }).join("") + `</div>`).join("");
 $("list").innerHTML = html || `<div class="empty">Nothing matches. Try another search or area.</div>`;
 const t = C.filter(c => triedCountry(c.id)).length;
 $("stat").innerHTML = `${t}<small>of ${C.length} countries tried by ${esc(who())}</small>`;
}
$("list").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) openCountry(b.dataset.c); });
["q","zone","untried","halal"].forEach(id => $(id).addEventListener("input", renderList));
$("halal").addEventListener("input", () => { paintMap(); if (curC) renderPanel(); });

/* ---------- map ---------- */
const svg = d3.select("#map"), g = svg.append("g");
let paths, dots, zoom, gPath, featById = {};
async function drawMap(){
 try {
  const topo = await (await fetch("world.json")).json();
  const feats = topojson.feature(topo, topo.objects.countries).features.filter(f => f.id !== "010");
  // world.json already has Occupied Palestine as one shape on the 1923 Mandate outline (see scripts/build_world.js).
  // Hawaii gets its own shape: lift its islands out of the United States.
  const us = feats.find(f => f.id === "840");
  if (us && us.geometry.type === "MultiPolygon") {
   const isHI = poly => { const [x, y] = poly[0][0]; return x < -154 && x > -161 && y > 18 && y < 23; };
   const hiPolys = us.geometry.coordinates.filter(isHI);
   if (hiPolys.length) {
    us.geometry = { type: "MultiPolygon", coordinates: us.geometry.coordinates.filter(p => !isHI(p)) };
    feats.push({ type: "Feature", id: "HI", properties: { name: "Hawaii" }, geometry: { type: "MultiPolygon", coordinates: hiPolys } });
   }
  }
  const el = $("map"), W = el.clientWidth, H = el.clientHeight;
  const proj = d3.geoNaturalEarth1().fitExtent([[8,8],[W-8,H-8]], {type:"FeatureCollection",features:feats});
  const path = d3.geoPath(proj); gPath = path; feats.forEach(f => featById[f.id] = f);
  paths = g.selectAll("path").data(feats).join("path").attr("d", path)
   .attr("data-id", d => d.id).on("click", (e,d) => byId[d.id] && openCountry(d.id))
   .on("mousemove", (e,d) => tip(e, d)).on("mouseleave", () => $("tip").style.opacity = 0);
  const small = feats.filter(f => byId[f.id] && path.area(f) < 60);
  dots = g.selectAll("circle").data(small).join("circle").attr("r", 4.5)
   .attr("cx", d => path.centroid(d)[0]).attr("cy", d => path.centroid(d)[1])
   .on("click", (e,d) => openCountry(d.id)).on("mousemove", (e,d) => tip(e,d)).on("mouseleave", () => $("tip").style.opacity = 0);
  zoom = d3.zoom().scaleExtent([1,14]).translateExtent([[0,0],[W,H]]).on("zoom", e => { g.attr("transform", e.transform); dots.attr("r", 4.5 / e.transform.k); });
  svg.call(zoom);
  $("mapLoad").remove(); paintMap();
  if (window.onMapReady) try { window.onMapReady(); } catch (e) { console.error(e); }
 } catch (err) { $("mapLoad").textContent = "The map couldn't load. The country list below still works."; }
}
function tip(e, d){
 const c = byId[d.id], t = $("tip"), r = $("map").getBoundingClientRect();
 t.textContent = c ? `${c.c} · ${c.spots.length} spot${c.spots.length>1?"s":""}` : (d.properties.name + " · no standout spot yet");
 t.style.left = (e.clientX - r.left) + "px"; t.style.top = (e.clientY - r.top) + "px"; t.style.opacity = 1;
}
function paintMap(){
 if (!paths) return;
 const cls = d => byId[d.id] ? (triedCountry(d.id) ? "on done" : "on") : "off";
 document.querySelector(".mapbox").classList.toggle("halal", halalOnly());
 paths.attr("class", d => cls(d) + (hasHalal(d.id) ? " hal" : ""));
 dots.attr("class", d => cls(d) + (hasHalal(d.id) ? " hal" : "")).attr("fill", d => triedCountry(d.id) ? "var(--green)" : "var(--red)");
}
$("zin").onclick = () => zoom && svg.transition().call(zoom.scaleBy, 1.6);
$("zout").onclick = () => zoom && svg.transition().call(zoom.scaleBy, 1/1.6);
// Small hooks for add-ons such as birthday/birthday.js.
window.mapApi = { feature: id => featById[id], path: () => gPath, ready: () => !!paths, fly: (id, tab) => flyToCountry(id, tab) };
$("zre").onclick = () => { clearPulse(); zoom && svg.transition().call(zoom.transform, d3.zoomIdentity); };
// Zoom the map onto one country. For countries in several pieces (USA, France...), frame the biggest piece.
function zoomToCountry(cid){
 const f = featById[cid]; if (!zoom || !f) return Promise.resolve();
 let shape = f;
 if (f.geometry.type === "MultiPolygon") shape = f.geometry.coordinates.map(c => ({type:"Polygon", coordinates:c})).reduce((a,b) => gPath.area(b) > gPath.area(a) ? b : a);
 const [[x0,y0],[x1,y1]] = gPath.bounds(shape), el = $("map"), W = el.clientWidth, H = el.clientHeight;
 const k = Math.max(1, Math.min(14, 0.42 / Math.max((x1-x0)/W, (y1-y0)/H)));
 // On wide screens the details panel covers the right side, so centre the country in the part left uncovered.
 const mr = el.getBoundingClientRect(), panelLeft = innerWidth - Math.min(520, innerWidth);
 const cx = innerWidth > 900 && panelLeft < mr.right ? Math.max(W*0.25, (panelLeft - mr.left) / 2) : W/2;
 const t = d3.zoomIdentity.translate(cx, H/2).scale(k).translate(-(x0+x1)/2, -(y0+y1)/2);
 const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
 return new Promise(res => svg.transition().duration(reduce ? 0 : 1100).ease(d3.easeCubicInOut).call(zoom.transform, t).on("end interrupt", res));
}
async function flyToCountry(cid, tab){
 const box = document.querySelector(".mapbox"), r = box.getBoundingClientRect();
 if (r.top < 0 || r.bottom > innerHeight) { box.scrollIntoView({behavior:"smooth", block:"center"}); await new Promise(r => setTimeout(r, 500)); }
 clearPulse();
 await zoomToCountry(cid);
 paths && paths.classed("sel", d => d.id === cid);
 pulseCountry(cid);
 setTimeout(() => openCountry(cid, tab), 450);
}
// Bright orange outline that flares once, then stays as a steady outline.
function pulseCountry(cid){
 const f = featById[cid]; if (!f || !gPath) return;
 g.append("path").attr("class", "pulse").attr("d", gPath(f));
}
function clearPulse(){ g.selectAll(".pulse").remove(); }

/* ---------- panel ---------- */
let curC = null, curTab = "";
function openCountry(cid, tab){
 curC = cid; curTab = tab || ""; renderPanel();
 const p = $("panel"); p.classList.add("open"); p.setAttribute("aria-hidden","false"); p.scrollTop = 0;
 paths && paths.classed("sel", d => d.id === cid);
 setTimeout(() => p.querySelector(".x")?.focus(), 50);
}
function closePanel(){ const p = $("panel"); p.classList.remove("open"); p.setAttribute("aria-hidden","true"); curC = null; paths && paths.classed("sel", false); }
const stars = n => "★".repeat(n) + "☆".repeat(5-n);
function reviewBlock(v, owner){
 const name = owner ? (isOwner() ? "You" : OWNER_NAME) : "You";
 return `<div class="rev ${owner?"":"mine"}"><div><span class="stars" aria-label="${v.rating||0} of 5 stars">${stars(v.rating||0)}</span> <b>${esc(name)}</b> <span class="note">${esc(fmtDate(v.visit_date))}</span>${owner?"":` <span class="lock">🔒 Only you can see this</span>`}</div>
  ${v.fav?`<div class="fav"><span>Favorite dishes</span>${esc(v.fav)}</div>`:""}${v.also?`<p class="note"><b>Also ordered:</b> ${esc(v.also)}</p>`:""}${v.review?`<p>${esc(v.review)}</p>`:""}${(v.photos||[]).length?`<div class="ph-row">${v.photos.map(p => img(p, owner)).join("")}</div>`:""}</div>`;
}
function spotCard(s, rank){
 const mapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${s.n} ${s.a} GA`);
 const zv = blog[s.key], fv = isFriend() ? mineV[s.key] : null, my = beenSpot(s);
 const act = !sb ? "" : !me ? `<button type="button" data-signin="1">Sign in to log a visit</button>`
  : `<button type="button" class="pri" data-log="${s.key}">${myOwn()[s.key] ? (isOwner()?"Edit my review":"Edit my visit") : (isOwner()?"Write a review":"Log my visit")}</button>`;
 return `<div class="spot ${my?"tried":""}"><h3>${rank?`<span class="rk">${rank}</span>`:""}${esc(s.n)}</h3>
   <div class="meta"><span>${esc(s.a)}</span>${s.g?`<span class="gr" title="Google rating, Dec 2026">★ ${s.g[0]} · ${s.g[1]>=10000?"10k+":Number(s.g[1]).toLocaleString()} reviews</span>`:""}<span class="tag">${"$".repeat(s.p)}</span>${ZN[s.z]?`<span class="tag t">${esc(ZN[s.z])}</span>`:""}${zv?`<span class="tag gd">${esc(OWNER_NAME)} ate here ✓</span>`:""}${fv?`<span class="tag gd">You've been ✓</span>`:""}${s.h===1?`<span class="tag hl" title="${esc(s.hs||"Fully halal, per Zabihah")}">☪ Halal</span>`:s.h===2?`<span class="tag hp" title="Some meats halal, per Zabihah. Ask when ordering.">☪ Partly halal</span>`:""}</div>
   <p><b>Order:</b> ${esc(s.d)}</p><p class="note">${esc(s.why)}${s.s?` · Source: ${esc(s.s)}`:""}</p>
   <div class="acts">${act}<a class="btn" href="${mapsUrl}" target="_blank" rel="noopener">Directions</a></div>
   ${zv ? reviewBlock(zv, true) : ""}${fv ? reviewBlock(fv, false) : ""}
   </div>`;
}
function renderPanel(){
 const c = byId[curC]; if (!c) return;
 const regs = c.regions || [];
 if (curTab && !regs.some(r => r.r === curTab)) curTab = "";
 const reg = regs.find(r => r.r === curTab);
 const hal = halalOnly(), hf = a => hal ? a.filter(s => s.h) : a;
 const list = hf(reg ? reg.spots : c.spots);
 $("panel").innerHTML = `<div class="ph"><div><div class="note">${esc(c.reg)}</div><h2>${esc(c.c)}</h2></div><button class="x" type="button" aria-label="Close">×</button></div>
 <h3 style="margin-top:8px">Most authentic dishes to try</h3>
 ${c.dishes.map(d => `<div class="dish"><b>${esc(d[0])}</b><span>${esc(d[1])}</span></div>`).join("")}
 <h3 style="margin-top:22px">Where to go</h3>
 ${regs.length ? `<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="${!reg}" class="${!reg?"on":""}" data-tab="">Best overall</button>${regs.map(r => `<button type="button" role="tab" aria-selected="${reg===r}" class="${reg===r?"on":""}" data-tab="${esc(r.r)}">${esc(r.r)}</button>`).join("")}</div>` : ""}
 ${reg ? `<p class="note">${esc(reg.d||"")}</p>` : ""}
 ${list.map((s,i) => spotCard(s, i+1)).join("")}
 ${hal && !list.length ? `<p class="note">No halal spot in this list. Untick “Only halal places” to see all.</p>` : ""}
 ${!reg && hf(c.yours||[]).length ? `<h3 style="margin-top:22px">More places ${esc(OWNER_NAME)} has tried</h3>${hf(c.yours).map(s => spotCard(s, 0)).join("")}` : ""}`;
}
$("panel").addEventListener("click", e => {
 if (e.target.closest(".x")) return closePanel();
 const t = e.target.closest("[data-tab]"); if (t) { curTab = t.dataset.tab; renderPanel(); return; }
 if (e.target.closest("[data-signin]")) return openAuth();
 const b = e.target.closest("[data-log]"); if (b) return openLog(b.dataset.log);
 const im = e.target.closest("img[data-full]"); if (im) openLightbox(im.dataset.full);
});
function openLightbox(u){ const l = $("lb"); l.querySelector("img").src = u; l.classList.add("open"); }
$("lb").onclick = () => $("lb").classList.remove("open");
document.addEventListener("keydown", e => {
 if (e.key !== "Escape") return;
 if ($("lb").classList.contains("open")) $("lb").classList.remove("open");
 else if ($("logM").classList.contains("open")) closeLog();
 else if ($("authM").classList.contains("open")) closeAuth();
 else if ($("wheelM").classList.contains("open")) closeWheel();
 else closePanel();
});

/* ---------- sign in ---------- */
function openAuth(){
 if (!sb) return;
 $("gBtn").hidden = $("aOr").hidden = !S.GOOGLE_SIGN_IN;
 $("aStat").textContent = ""; $("aSend").disabled = false;
 $("authM").classList.add("open"); setTimeout(() => (S.GOOGLE_SIGN_IN ? $("gBtn") : $("aEmail")).focus(), 30);
}
function closeAuth(){ $("authM").classList.remove("open"); }
$("aClose").onclick = closeAuth;
$("authM").addEventListener("click", e => { if (e.target.id === "authM") closeAuth(); });
$("gBtn").onclick = async () => {
 const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
 if (error) $("aStat").textContent = "Google sign-in isn't working right now. Try the email link instead.";
};
$("authF").onsubmit = async e => {
 e.preventDefault();
 const email = $("aEmail").value.trim(); if (!email) return;
 $("aSend").disabled = true; $("aStat").textContent = "Sending…";
 const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
 if (error) {
  $("aSend").disabled = false;
  $("aStat").textContent = /rate|limit|security purposes/i.test(error.message) ? "Too many sign-in emails just now. Wait a few minutes and try again." : "Couldn't send the email. Check the address and try again.";
 } else $("aStat").textContent = `Check ${email} for a sign-in link. You can close this window.`;
};

/* ---------- log visit ---------- */
let logKey = null, rating = 0, photos = [], startPhotos = [];
const spotByKey = k => { for (const c of C) for (const s of allSpots(c)) if (s.key === k) return [c, s]; return []; };
const editOwner = () => isOwner();
function drawRate(){ $("fRate").innerHTML = [1,2,3,4,5].map(i => `<button type="button" class="${i<=rating?"on":""}" data-r="${i}" aria-label="${i} star${i>1?"s":""}" aria-pressed="${i<=rating}">★</button>`).join(""); }
function drawThumbs(){ $("fThumbs").innerHTML = photos.map((p,i) => `<div>${img(p, editOwner())}<button type="button" data-rm="${i}" aria-label="Remove photo">×</button></div>`).join(""); }
$("fRate").onclick = e => { const b = e.target.closest("[data-r]"); if (b) { rating = +b.dataset.r; drawRate(); } };
$("fThumbs").onclick = e => { const b = e.target.closest("[data-rm]"); if (b) { photos.splice(+b.dataset.rm, 1); drawThumbs(); } };
function openLog(key){
 const [c, s] = spotByKey(key); if (!s || !me) return;
 logKey = key; const v = myOwn()[key] || {};
 $("logT").textContent = v.rating ? (isOwner() ? "Edit your review" : "Edit your visit") : (isOwner() ? "Write a review" : "Log a visit");
 $("logSub").textContent = `${s.n} · ${c.c}` + (isOwner() ? " · Everyone can read this" : " · Only you can see this");
 $("fDate").value = v.visit_date || today(); rating = v.rating || 0; $("fText").value = v.review || ""; $("fFav").value = v.fav || ""; $("fAlso").value = v.also || "";
 photos = [...(v.photos||[])]; startPhotos = [...photos];
 $("fDel").style.display = v.rating ? "" : "none"; $("fDel").dataset.sure = ""; $("fDel").textContent = "Delete";
 $("fStat").textContent = ""; $("fPh").value = "";
 drawRate(); drawThumbs(); $("logM").classList.add("open"); $("fDate").focus();
}
function closeLog(){ $("logM").classList.remove("open"); logKey = null; }
$("fCancel").onclick = () => { cleanupPhotos(photos.filter(p => !startPhotos.includes(p))); closeLog(); };
$("logM").addEventListener("click", e => { if (e.target.id === "logM") $("fCancel").click(); });
async function shrink(file){
 try {
  const bmp = await createImageBitmap(file); const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width*k); cv.height = Math.round(bmp.height*k);
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
  return await new Promise(r => cv.toBlob(b => r(b || file), "image/jpeg", .85));
 } catch { return file; }
}
const bucket = () => isOwner() ? "blog" : "private";
async function cleanupPhotos(list){ list = list.filter(p => !p.startsWith("migrated/")); if (list.length) try { await sb.storage.from(bucket()).remove(list); } catch {} }
$("fPh").onchange = async e => {
 const files = [...e.target.files]; if (!files.length) return;
 $("fSave").disabled = true;
 for (let i = 0; i < files.length; i++) {
  if (photos.length >= 12) { $("fStat").textContent = "Up to 12 photos per visit."; break; }
  $("fStat").textContent = `Uploading photo ${i+1} of ${files.length}…`;
  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}.jpg`;
  const path = isOwner() ? `reviews/${name}` : `${me}/${name}`;
  const { error } = await sb.storage.from(bucket()).upload(path, await shrink(files[i]), { contentType: "image/jpeg" });
  if (error) { $("fStat").textContent = "A photo couldn't upload. Try a smaller image."; continue; }
  if (!isOwner()) { const { data } = await sb.storage.from("private").createSignedUrl(path, 3600*24*7); if (data) signed[path] = data.signedUrl; }
  photos.push(path); drawThumbs();
 }
 if ($("fStat").textContent.startsWith("Uploading")) $("fStat").textContent = "Photos added. Save to keep them.";
 $("fSave").disabled = false; e.target.value = "";
};
$("logF").onsubmit = async e => {
 e.preventDefault(); if (!logKey) return;
 if (!rating) { $("fStat").textContent = "Pick a star rating first."; return; }
 const [c] = spotByKey(logKey);
 const row = { user_id: me, spot_key: logKey, cid: c.id, visit_date: $("fDate").value || null, rating,
  review: $("fText").value.trim().slice(0, 4000), fav: $("fFav").value.trim().slice(0, 300), also: $("fAlso").value.trim().slice(0, 300), photos };
 $("fStat").textContent = "Saving…"; $("fSave").disabled = true;
 const { data, error } = await sb.from("visits").upsert(row, { onConflict: "user_id,spot_key" }).select().single();
 $("fSave").disabled = false;
 if (error) { $("fStat").textContent = "Couldn't save. Check your connection and try again."; return; }
 cleanupPhotos(startPhotos.filter(p => !photos.includes(p)));
 myOwn()[logKey] = data; closeLog(); refresh();
};
$("fDel").onclick = async () => {
 if ($("fDel").dataset.sure !== "1") { $("fDel").dataset.sure = "1"; $("fDel").textContent = "Tap again to delete"; setTimeout(() => { $("fDel").dataset.sure = ""; $("fDel").textContent = "Delete"; }, 4000); return; }
 const { error } = await sb.from("visits").delete().eq("user_id", me).eq("spot_key", logKey);
 if (error) { $("fStat").textContent = "Couldn't delete. Try again."; return; }
 cleanupPhotos([...new Set([...startPhotos, ...photos])]);
 delete myOwn()[logKey]; closeLog(); refresh();
};

/* ---------- passport ---------- */
function renderPassport(){
 const owner = !(view === "mine" && isFriend());
 const v = Object.entries(shown()).sort((a,b) => (b[1].visit_date||"").localeCompare(a[1].visit_date||""));
 $("pgrid").innerHTML = v.length ? v.map(([k, x]) => { const [c, s] = spotByKey(k); if (!s) return "";
  return `<button class="pcard cc" style="padding:0" data-c="${c.id}">${x.photos?.length ? img(x.photos[0], owner) : ""}<div><b>${esc(s.n)}</b><span>${esc(c.c)}${x.visit_date?" · "+esc(fmtDate(x.visit_date)):""}</span><br><span class="stars">${stars(x.rating||0)}</span>${x.review?`<p class="note" style="margin:6px 0 0">${esc(x.review.slice(0,140))}${x.review.length>140?"…":""}</p>`:""}</div></button>`; }).join("")
  : owner ? `<div class="empty">No reviews yet.</div>` : `<div class="empty">No stamps yet. Open a country, pick a spot and tap “Log my visit”. Or spin the wheel and go eat somewhere new.</div>`;
}
$("pgrid").addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) openCountry(b.dataset.c); });

/* ---------- wheel ---------- */
const COLS = ["#d63d24","#0e7c6b","#e0a100","#2b5fa8","#a8327e","#5b8a2b"];
let pool = [], angle = 0, spinning = false;
const RECENT = [];
function rnd(n){ try { const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] % n; } catch { return Math.floor(Math.random()*n); } }
function buildWheel(){
 pool = C.filter(c => (!$("wUntried").checked || !triedCountry(c.id)) && (!$("wNear").checked || allSpots(c).some(s => s.z === "cobb")));
 if (!pool.length) { $("wheel").innerHTML = `<text text-anchor="middle" font-size="9" fill="currentColor">Nothing left. Untick a filter.</text>`; return; }
 const n = pool.length, a = 2*Math.PI/n, R = 100;
 $("wheel").innerHTML = pool.map((c,i) => {
  const a0 = i*a - Math.PI/2, a1 = a0 + a, mid = (a0+a1)/2, large = a > Math.PI ? 1 : 0;
  const d = n === 1 ? `M0,-${R}A${R},${R} 0 1 1 -0.01,-${R}Z` : `M0,0L${R*Math.cos(a0)},${R*Math.sin(a0)}A${R},${R} 0 ${large} 1 ${R*Math.cos(a1)},${R*Math.sin(a1)}Z`;
  const fs = Math.max(4, Math.min(9, 220/n)), deg = mid*180/Math.PI, label = c.c.length > 14 ? c.c.slice(0,13)+"…" : c.c;
  return `<path d="${d}" fill="${COLS[i%COLS.length]}" stroke="#fff" stroke-width=".6"/><text transform="rotate(${deg}) translate(${R-6},0)" text-anchor="end" dominant-baseline="middle" font-size="${fs}" fill="#fff" font-family="Figtree" font-weight="700">${esc(label)}</text>`;
 }).join("") + `<circle r="9" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.5"/>`;
}
function openWheel(){ $("wRes").innerHTML = ""; buildWheel(); $("wheelM").classList.add("open"); $("wSpin").focus(); }
function closeWheel(){ $("wheelM").classList.remove("open"); }
$("spinBtn").onclick = openWheel; $("wClose").onclick = closeWheel;
$("wheelM").addEventListener("click", e => { if (e.target.id === "wheelM") closeWheel(); });
["wUntried","wNear"].forEach(id => $(id).onchange = () => { if (!spinning) { angle = 0; $("wheel").style.transition = "none"; $("wheel").style.transform = "rotate(0deg)"; void $("wheel").offsetWidth; $("wheel").style.transition = ""; $("wRes").innerHTML = ""; buildWheel(); } });
$("wSpin").onclick = () => {
 if (spinning || !pool.length) return; spinning = true; $("wRes").innerHTML = "";
 const n = pool.length, seg = 360/n;
 let pick = rnd(n); for (let t = 0; t < 20 && n > RECENT.length + 1 && RECENT.includes(pool[pick].id); t++) pick = rnd(n);
 RECENT.push(pool[pick].id); if (RECENT.length > Math.min(10, Math.floor(n/3))) RECENT.shift();
 const target = 360 - (pick*seg + seg/2) + (rnd(1000)/1000 - .5)*seg*.6;
 angle += 360*5 + ((target - angle) % 360 + 360) % 360;
 $("wheel").style.transform = `rotate(${angle}deg)`;
 const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
 setTimeout(() => { spinning = false; const c = pool[pick];
  $("wRes").innerHTML = `<div class="note">Tonight you're eating</div><h3>${esc(c.c)}</h3><button type="button" class="pri" data-go="${c.id}">See the spots</button>`;
 }, reduce ? 50 : 4300);
};
$("wRes").addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) { closeWheel(); flyToCountry(b.dataset.go); } });

/* ---------- data ---------- */
function refresh(){ renderAcct(); renderLabels(); renderList(); paintMap(); renderPassport(); if (curC) renderPanel(); }
const keyed = rows => Object.fromEntries((rows||[]).map(r => [r.spot_key, r]));
async function loadAll(){
 if (!sb) return;
 const { data: site } = await sb.from("site").select("owner_id").eq("id", 1).maybeSingle();
 ownerId = site?.owner_id || null;
 if (ownerId) {
  const { data, error } = await sb.from("visits").select("*").eq("user_id", ownerId);
  if (error) $("pnote").textContent = "Reviews couldn't load right now. Refresh to try again.";
  blog = keyed(data);
 }
 mineV = {};
 if (isFriend()) {
  const { data } = await sb.from("visits").select("*").eq("user_id", me);
  mineV = keyed(data);
  const paths = Object.values(mineV).flatMap(v => v.photos || []).filter(p => !signed[p]);
  if (paths.length) {
   const { data: urls } = await sb.storage.from("private").createSignedUrls(paths, 3600*24*7);
   (urls||[]).forEach(u => { if (u.signedUrl) signed[u.path] = u.signedUrl; });
  }
 }
 refresh();
}
async function onSession(session){
 const was = me;
 me = session?.user?.id || null; myEmail = session?.user?.email || "";
 if (was !== me) { view = me ? "mine" : "blog"; closeAuth(); await loadAll(); if (isOwner()) view = "blog"; refresh(); }
}
refresh(); drawMap();
if (sb) {
 sb.auth.onAuthStateChange((_e, session) => { setTimeout(() => onSession(session), 0); });
 sb.auth.getSession().then(({ data }) => { if (!data.session) loadAll(); });
}
}
