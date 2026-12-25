import { MAIN, $, esc, lis, garde, sid, poste, Lien } from "./commun.js";
import { Visio, NIVEAUX } from "./visio.js";
import { VERSION } from "./version.js";
import { Maj } from "./maj.js";
let parle = [], S = null, code = "", vue = lis("tv-vue", "egal"), choix = 0, dernier = "", choisi = "", moi = sid(), infos = lis("tv-infos", false), rel = null;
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
    else if (m.t === "recharge") location.reload();
    else if (m.t === "etat") { S = m; garde("tv-z", m.z); if (m.vue + m.qui !== dernier) { dernier = m.vue + m.qui; vue = m.vue; choisi = m.qui; garde("tv-vue", vue); } taille(); maj.annonce(m.v); suis(); }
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
  const tous = visio.on ? [...visio.P.values()].filter((p) => p.g.type === "tel") : [], L = tous.filter((p) => p.g.m !== S?.m), chez = tous.find((p) => p.g.m === S?.m), A = $("#attente"), M = $("#mur");
  let K = $("#coin"); if (!chez) K?.remove(); else { // ce que filme mon téléphone, pour bien le poser
    if (!K) { K = Object.assign(document.createElement("div"), { id: "coin" }); K.innerHTML = "<video playsinline autoplay muted></video>"; $("video", K).muted = true; document.body.append(K); }
    const v = $("video", K); if (v.srcObject !== chez.flux) v.srcObject = chez.flux; if (v.paused) v.play().catch(() => {}); K.className = !L.length ? "seul" : S?.ct === "m" ? "moyen" : "";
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
    if (!e) { e = document.createElement("div"); e.className = "tuile"; e.dataset.id = p.id; e.innerHTML = `<video playsinline autoplay muted></video><b></b><i></i><s>${MAIN}</s>`; const v = $("video", e); v.muted = true; v.onresize = v.onloadedmetadata = () => e.classList.toggle("debout", v.videoHeight > v.videoWidth); M.append(e); }
    const v = $("video", e); if (v.srcObject !== p.flux) v.srcObject = p.flux; const n = S?.son ? S.vol?.[p.g.m] ?? 1 : 0; v.volume = n; if (v.muted !== (n === 0)) v.muted = n === 0; if (v.paused) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    e.classList.toggle("parle", parle.includes(p.id)); e.classList.toggle("main", !!visio.gens.find((g) => g.sid === p.id)?.main); $("b", e).textContent = p.g.nom; $("i", e).textContent = p.pc.connectionState === "connected" ? "" : p.ok ? "Reconnexion…" : p.lent ? "Liaison impossible" : "Connexion…";
  }
  M.querySelectorAll(".tuile").forEach((e) => { if (!L.some((p) => p.id === e.dataset.id)) e.remove(); });
  const T = [...M.querySelectorAll(".tuile")]; if (choix >= T.length) choix = 0; const fixe = L.find((p) => p.g.m === choisi), voix = L.find((p) => parle.includes(p.id)); // la personne choisie, sinon celle qui parle
  if (vue !== "egal" && (fixe || voix)) { const i = T.findIndex((e) => e.dataset.id === (fixe || voix).id); if (i >= 0) choix = i; } T.forEach((e, i) => e.classList.toggle("vedette", i === choix));
  M.dataset.n = T.length; for (const c of ["petite", "moyenne", "seul"]) M.classList.toggle(c, vue === c && T.length > 1); M.classList.toggle("grand", vue !== "egal" && T.length > 1);
}

/* Le rétro mesure sa propre fluidité et demande une image plus légère s'il n'y arrive pas. */
setInterval(async () => {
  if (!visio.on || !visio.P.size) { $("#mes")?.remove(); return; }
  const L = await visio.mesures();
  for (const m of L) {
    const p = visio.P.get(m.sid); if (!p || p.g.m === S?.m || m.etat !== "connected" || m.premiere || m.ips === undefined) continue;
    const vise = NIVEAUX[p.niveau].i, mal = m.jetees > m.ips * 2 * 0.25 || m.gels > 0 || m.ips < vise * 0.55; // le temps de décodage ne compte pas : le Yaber met 48 ms par image mais en affiche bien 25 par seconde, sans perte
    p.mal = mal ? (p.mal || 0) + 1 : Math.max(0, (p.mal || 0) - 0.5); p.bien = mal ? 0 : (p.bien || 0) + 1;
    if (p.mal >= 4 && p.niveau < NIVEAUX.length - 1) { if (Date.now() - (p.monte || 0) < 60000) p.plafond = p.niveau + 1; p.niveau++; p.mal = p.bien = 0; visio.dire(p.id, { niveau: p.niveau }); }
    else if (p.bien >= 45 && p.niveau > (p.plafond || 0)) { p.niveau--; p.bien = 0; p.monte = Date.now(); visio.dire(p.id, { niveau: p.niveau }); }
    m.niveau = p.niveau + 1;
  }
  const info = `${innerWidth}x${innerHeight}, ${navigator.hardwareConcurrency || "?"} cœurs, Chrome ${navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] || "?"}, Android ${navigator.userAgent.match(/Android (\d+)/)?.[1] || "?"}`;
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
function taille() { const z = lis("tv-z", 100), u = (Math.min(innerHeight, (innerWidth * 9) / 16) * z) / 10000, m = (100 - z) / 2, R = document.body.style; R.setProperty("--u", u + "px"); R.setProperty("--mh", (innerHeight * m) / 100 + "px"); R.setProperty("--mw", (innerWidth * m) / 100 + "px"); }
addEventListener("resize", taille); taille();
const maj = new Maj({ libre: () => !visio.on && !S?.appel, change() {} });
window.__visio = visio; peint();
