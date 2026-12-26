import { MAIN, $, esc, lis, garde, sid, poste, Lien } from "./commun.js";
import { Visio, NIVEAUX } from "./visio.js";
import { VERSION } from "./version.js";
import { Maj } from "./maj.js";
import { plan, range } from "./plan.js";
import { ambiance } from "./ambiance.js";
import { vole, compte } from "./fete.js";
const VIDE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"; // évite le gros symbole « lecture » d'Android
let parle = [], S = null, code = "", vue = lis("tv-vue", "egal"), choix = 0, dernier = "", choisi = "", moi = sid(), infos = lis("tv-infos", false), rel = null;
let coul = "vif", lourd = false; const couleurs = () => (document.body.dataset.coul = lourd ? "nat" : coul || "vif");
const id = () => lis("ecran", null);

const visio = new Visio({ ecran: true, envoie: (o) => lien.envoie(o), change: () => peint(), ice: () => { const e = id(); return poste("/api/ice", { ecran: e?.id, secret: e?.secret }); } });
const lien = new Lien(() => "/ws?role=ecran", {
  ouvert() { const e = id(); lien.envoie({ t: "ecran", v: VERSION, sid: moi, id: e?.id, secret: e?.secret }); },
  etat(ok) { clearTimeout(rel); if (ok) $("#coupure").hidden = true; else rel = setTimeout(() => ($("#coupure").hidden = false), 4000); },
  recu(m) {
    if (m.t === "code") { code = m.c; S = null; clearTimeout(lien.r); lien.r = setTimeout(() => lien.envoie({ t: "ecran", v: VERSION, sid: moi }), m.duree * 1000 - 5000); peint(); }
    else if (m.t === "lie") { garde("ecran", { id: m.id, secret: m.secret }); code = ""; clearTimeout(lien.r); }
    else if (m.t === "refus") { if (m.r === "delie") { try { localStorage.removeItem("visio-ecran"); } catch {} visio.arrete(); lien.refait(); } }
    else if (m.t === "sig") visio.recoit(m); else if (m.t === "parle") { parle = m.l; peint(); } else if (m.t === "parti") visio.parti(m.sid);
    else if (m.t === "reaction") vole(m.k, m.nom); else if (m.t === "photo") compte(m.nom);
    else if (m.t === "recharge") maj.force();
    else if (m.t === "bip") try { const C = (window.__ac ||= new AudioContext()); C.resume(); [523, 659, 784].forEach((f, i) => { const o = C.createOscillator(), g = C.createGain(), t = C.currentTime + 0.1 + i * 0.45; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g).connect(C.destination); o.start(t); o.stop(t + 0.42); }); } catch {}
    else if (m.t === "etat") { S = m; garde("tv-z", m.z); garde("tv-amb", m.amb); document.body.dataset.amb = ambiance(m.amb); if (coul !== m.coul) { coul = m.coul; lourd = false; } couleurs(); if (m.vue + m.qui !== dernier) { dernier = m.vue + m.qui; vue = m.vue; choisi = m.qui; garde("tv-vue", vue); } taille(); maj.annonce(m.v); suis(); }
  },
});
async function suis() {
  const dedans = !!S?.appel?.gens.some((g) => g.sid === moi);
  if (dedans && !visio.on) await visio.demarre(moi).catch(() => {});
  if (!dedans && visio.on && (!S?.appel || !S.appel.gens.some((g) => g.m === S.m && g.type === "tel"))) { clearTimeout(suis.t); suis.t = setTimeout(() => { if (!S?.appel?.gens.some((g) => g.sid === moi)) visio.arrete(); }, S?.appel ? 6000 : 0); }
  if (S?.appel && visio.on) visio.accorde(S.appel.gens, S.codec);
  peint();
}
function peint() {
  const tous = visio.on ? [...visio.P.values()].filter((p) => p.g.type === "tel") : [], mienne = tous.find((p) => p.g.m === S?.m), autres = tous.filter((p) => p !== mienne), rang = (p) => (p === mienne ? 99 : (S?.appel?.gens || []).findIndex((g) => g.sid === p.id)), L = range((autres.length && S?.ct === "t" ? tous : autres).sort((x, y) => rang(x) - rang(y)), S?.ordre, (p) => p.g.m), chez = L.includes(mienne) ? null : mienne, A = $("#attente"), M = $("#mur");
  let K = $("#coin"); if (!chez) K?.remove(); else { // ce que filme mon téléphone, pour bien le poser
    if (!K) { K = Object.assign(document.createElement("div"), { id: "coin" }); K.innerHTML = `<video playsinline autoplay muted poster="${VIDE}"></video><span></span>`; const w = $("video", K); w.muted = true; w.onresize = w.onloadedmetadata = () => peint(); document.body.append(K); }
    const v = $("video", K); if (v.srcObject !== chez.flux) v.srcObject = chez.flux; if (v.paused) v.play().catch(() => {}); $("span", K).textContent = chez.pause ? "Appli en pause" : v.videoWidth ? "" : chez.pc.connectionState === "connected" ? "Image en préparation…" : chez.lent ? "Liaison impossible" : "Connexion…"; K.className = (!L.length ? "seul" : S?.ct === "m" ? "moyen" : "") + " " + (S?.pos || "bd");
  }
  A.classList.toggle("cote", !!chez);
  A.hidden = !!L.length; M.hidden = !L.length;
  if (!L.length) {
    const appelant = S?.appel && S.appel.gens.find((g) => g.m === (S.appel.sonne?.par || S.appel.par));
    const h = !S && !code ? `<h1>Connexion…</h1>` : !S ? `<p>Sur ton téléphone : Réglages, onglet Écran, puis tape ce code</p><div class="code">${esc(code)}</div>`
      : S.appel && S.appel.par !== S.m && !visio.on ? `<h1>${esc(appelant?.nom || "La famille")} appelle</h1><p>Réponds sur ton téléphone</p>`
      : S.appel && visio.on ? `<h1>En attente des autres</h1><p>L’image arrivera ici toute seule</p><div class="points"><u></u><u></u><u></u></div>` : `<h1>Prêt</h1><p>Lance ou accepte un appel sur ton téléphone, l’image arrive ici</p>`;
    const v = `<img class="logo" src="/icons/logo.webp" alt="Visio Family par Dam">${h}<small>Visio Family ${VERSION}${S ? " · " + esc(S.maison) : ""}</small>`; if (A._v !== v) { A._v = v; A.innerHTML = v; }
  }
  for (const p of L) {
    let e = M.querySelector(`[data-id="${p.id}"]`);
    if (!e) { e = document.createElement("div"); e.className = "tuile"; e.dataset.id = p.id; e.innerHTML = `<video playsinline autoplay muted poster="${VIDE}"></video><b></b><i></i><s>${MAIN}</s>`; const v = $("video", e); v.muted = true; v.onresize = v.onloadedmetadata = () => dispose(); M.append(e); }
    const v = $("video", e), ici = p.g.m === S?.m; if (v.srcObject !== p.flux) v.srcObject = p.flux; const n = S?.son && !ici ? S.vol?.[p.g.m] ?? 1 : 0; v.volume = n; if (v.muted !== (n === 0)) v.muted = n === 0; if (v.paused) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    e.classList.toggle("parle", parle.includes(p.id) || (ici && parle.includes("moi"))); e.classList.toggle("main", !!visio.gens.find((g) => g.sid === p.id)?.main); $("b", e).textContent = p.g.nom; e.dataset.c = p.g.c || 0; e.classList.toggle("pause", !!p.pause); $("i", e).textContent = visio.etat(p);
  }
  M.querySelectorAll(".tuile").forEach((e) => { if (!L.some((p) => p.id === e.dataset.id)) e.remove(); });
  liste = L; if (choix >= L.length) choix = 0; const fixe = L.findIndex((p) => p.g.m === choisi), voix = L.findIndex((p) => parle.includes(p.id)); // la personne choisie, sinon celle qui parle
  if (fixe >= 0) choix = fixe; else if (vue !== "egal" && voix >= 0) choix = voix; dispose();
}
let liste = []; const essayes = new Set();
function dispose() { // place chaque image selon sa forme : ni marge vide, ni visage coupé
  const M = $("#mur"), L = M.clientWidth, H = M.clientHeight; if (!L || !liste.length) return; const el = (p) => M.querySelector(`[data-id="${p.id}"]`);
  const P = plan(liste.map((p) => { const v = $("video", el(p) || M); return { id: p.id, r: v?.videoWidth ? v.videoWidth / v.videoHeight : 16 / 9 }; }), L, H, { e: H * (document.body.dataset.amb === "sobre" ? 0.018 : 0.036), vue, grand: liste[choix]?.id, cote: S?.cote });
  for (const p of liste) { const e = el(p), q = P[p.id]; if (!e) continue; e.hidden = !q; e.classList.toggle("vedette", vue !== "egal" && p === liste[choix]); if (q) { e.classList.toggle("mini", q.h < H * 0.36); e.style.cssText = `left:${q.x}px;top:${q.y}px;width:${q.l}px;height:${q.h}px`; } }
}

/* Le rétro mesure sa propre fluidité et demande une image plus légère s'il n'y arrive pas. */
setInterval(async () => {
  if (!visio.on || !visio.P.size) { $("#mes")?.remove(); return; }
  const L = await visio.mesures();
  for (const m of L) {
    { const v = document.querySelector(`#mur [data-id="${m.sid}"] video`); m.sort = !!(S?.son && m.audio && v && !v.muted && !v.paused); m.bloque = !!(S?.son && m.audio && v?.muted && (S.vol?.[visio.P.get(m.sid)?.g.m] ?? 1) > 0); }
    const x = visio.P.get(m.sid); if (x && m.etat === "connected") { // reliée mais toujours rien à l'écran au bout de 8 secondes : on demande un autre format, une seule fois
      const v = document.querySelector(`[data-id="${m.sid}"] video`) || (x.g.m === S?.m && $("#coin video")); x.okA ||= Date.now(); m.noir = !v?.videoWidth; m.decodees = x.avant?.dec || 0;
      if (m.noir && Date.now() - x.okA > 8000 && !essayes.has(m.sid)) { essayes.add(m.sid); m.repare = true; visio.autreFormat(m.sid); }
    }
    const p = visio.P.get(m.sid); if (!p || p.g.m === S?.m || m.etat !== "connected" || m.premiere || m.ips === undefined) continue;
    const vise = NIVEAUX[p.niveau].i, mal = m.jetees > m.ips * 2 * 0.25 || m.gels > 0 || m.ips < vise * 0.55; // le temps de décodage ne compte pas : le Yaber met 48 ms par image mais en affiche bien 25 par seconde, sans perte
    p.mal = mal ? (p.mal || 0) + 1 : Math.max(0, (p.mal || 0) - 0.5); p.bien = mal ? 0 : (p.bien || 0) + 1;
    if (p.mal >= 4 && coul !== "nat" && !lourd) { lourd = true; p.mal = 0; couleurs(); } // trop lourd pour cet écran : on enlève d'abord le renfort des couleurs
    else if (p.mal >= 4 && p.niveau < NIVEAUX.length - 1) { if (Date.now() - (p.monte || 0) < 60000) p.plafond = p.niveau + 1; p.niveau++; p.mal = p.bien = 0; visio.dire(p.id, { niveau: p.niveau }); }
    else if (p.bien >= 45 && p.niveau > (p.plafond || 0)) { p.niveau--; p.bien = 0; p.monte = Date.now(); visio.dire(p.id, { niveau: p.niveau }); }
    m.niveau = p.niveau + 1;
  }
  const info = `${innerWidth}x${innerHeight}, ${navigator.hardwareConcurrency || "?"} cœurs, Chrome ${navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || "?"}, Android ${navigator.userAgent.match(/Android (\d+)/)?.[1] || "?"}, couleurs ${lourd ? "naturelles, renfort trop lourd" : { nat: "naturelles", vif: "vives", fort: "très vives" }[coul]}`;
  lien.envoie({ t: "mesure", l: L, info });
  if (infos) { let e = $("#mes") || document.body.appendChild(Object.assign(document.createElement("pre"), { id: "mes" })); e.textContent = L.map((m) => `${m.nom} : ${m.l}x${m.h}, ${m.ips} images/s, ${m.kbps} kb/s, ${m.codec}, qualité ${m.niveau || 1}/4`).join("\n"); } else $("#mes")?.remove();
}, 2000);

addEventListener("keydown", (e) => { // télécommande : OK = disposition, gauche/droite = qui est en grand, haut/bas = mesures
  const n = document.querySelectorAll("#mur .tuile").length; if (e.repeat) return;
  if (e.key === "Enter" || e.key === " ") { const O = ["egal", "petite", "moyenne", "seul"]; vue = O[(O.indexOf(vue) + 1) % 4]; garde("tv-vue", vue); } else if (e.key === "ArrowRight" && n) { choisi = ""; choix = (choix + 1) % n; } else if (e.key === "ArrowLeft" && n) { choisi = ""; choix = (choix + n - 1) % n; }
  else if (e.key === "ArrowUp" || e.key === "ArrowDown") { infos = e.key === "ArrowUp"; garde("tv-infos", infos); } else return;
  e.preventDefault(); peint();
});
navigator.wakeLock?.request("screen").catch(() => {});
/* Tout est proportionnel à la hauteur de l'image, quel que soit l'écran. La taille se règle depuis le téléphone. */
function taille() { const z = lis("tv-z", 100), u = (Math.min(innerHeight, (innerWidth * 9) / 16) * z) / 10000, m = (100 - z) / 2, R = document.body.style; R.setProperty("--u", u + "px"); R.setProperty("--mh", (innerHeight * m) / 100 + "px"); R.setProperty("--mw", (innerWidth * m) / 100 + "px"); dispose(); }
addEventListener("resize", taille); setTimeout(taille);
const maj = new Maj({ libre: () => !visio.on && !S?.appel, change() {} });
document.body.dataset.amb = ambiance(lis("tv-amb", "saison")); window.__visio = visio; peint();
