import { MAIN, $, esc, lis, garde, sid, poste, Lien, morphe, pose } from "./commun.js";
import { Visio } from "./visio.js";
import { VERSION, HISTORIQUE } from "./version.js";
import { plan, range } from "./plan.js";
import { AMBIANCES, ambiance } from "./ambiance.js";
import { Maj, neuve } from "./maj.js";
import { REACTIONS, ACCESSOIRES, vole, compte } from "./fete.js";
import { SONNERIES, TONALITES, joue } from "./sonne.js";

const cle = location.pathname.split("/")[2] || "";
let S = null, lien = null, enLigne = false, onglet = "son", moi = "", veut = false, ignore = 0, mesureTv = null, bilan = [], occupe = false;
const volumes = lis("volumes", {}); let ac = null;
const ICONES = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>', micno: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3M3 3l18 18"/>',
  cam: '<rect x="2.500" y="6.500" width="12.500" height="11" rx="2.500"/><path d="M15 11l6-3.500v9L15 13"/>', camno: '<rect x="2.500" y="6.500" width="12.500" height="11" rx="2.500"/><path d="M15 11l6-3.500v9L15 13M3 3l18 18"/>',
  tour: '<path d="M4 12a8 8 0 0113.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 01-13.700 5.600L4 15.500M4 20v-4.500h4.500"/>', regl: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>',
  fin: '<path fill="currentColor" d="M3 15.500c-.8-2 .2-4 2-5 4.500-2.300 9.500-2.300 14 0 1.800 1 2.800 3 2 5l-4.500-.8-.6-2.700c-2.500-.9-5.300-.9-7.800 0l-.6 2.700z"/>',
  son: '<path d="M4 9.500v5h4l5 4v-13l-5 4zM16.500 9a4.500 4.500 0 010 6M19 6.500a8 8 0 010 11"/>', ecran: '<rect x="3" y="4.500" width="18" height="12" rx="2"/><path d="M8.500 20.500h7M12 16.500v4"/>', famille: '<circle cx="8.500" cy="8" r="3.200"/><circle cx="16.500" cy="9" r="2.500"/><path d="M2.500 19c.5-7 11.500-7 12 0M16 14c3-.6 5 1.500 5.500 5"/>', ambiance: '<rect x="3" y="4.500" width="18" height="15" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="15.500" cy="9" r="1.200"/>', apropos: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.1"/>',  pivot: '<rect x="3.500" y="3" width="8.500" height="14" rx="2"/><path d="M15 12.500h4a2 2 0 012 2V19a2 2 0 01-2 2H9.500M16 4a5 5 0 014 4.500M20 8.500l1.600-1.700M20 8.500l-2-1.300"/>', rire: '<circle cx="12" cy="12" r="8.800"/><path d="M8 14c1.500 3 6.500 3 8 0M9 9.500v.1M15 9.500v.1"/>', photo: '<rect x="3" y="6.500" width="18" height="13" rx="2.500"/><path d="M8.500 6.500L10 4h4l1.500 2.500"/><circle cx="12" cy="13" r="3.600"/>', grand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', croix: '<path d="M6 6l12 12M18 6L6 18"/>', petit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', moins: '<path d="M6 12h12"/>', plus: '<path d="M6 12h12M12 6v12"/>',
};
const ic = (k, t = 28) => `<svg aria-hidden="true" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[k]}</svg>`;
const info = (t) => { const e = $("#info"); e.textContent = t; e.classList.add("vu"); clearTimeout(info.t); info.t = setTimeout(() => e.classList.remove("vu"), 6000); };
const theme = (t) => { document.body.dataset.theme = t; $("meta[name=theme-color]").content = t === "soir" ? "#05272D" : "#FFFFFF"; };
theme(lis("theme", "clair")); document.body.dataset.amb = ambiance(lis("amb", "saison"));

const visio = new Visio({ envoie: (o) => lien?.envoie(o), change: () => peintAppel(), ice: () => poste("/api/ice", { cle }) });
visio.agc = lis("agc", false); visio.face = lis("face", "user"); visio.cadre = lis("cadre", "fixe"); visio.cadreur.force = lis("force", 2.4);
visio.fermee = (id) => { const s = sons.get(id); if (s) { try { s.src.disconnect(); s.g.disconnect(); } catch {} sons.delete(id); } };
let parle = [], main = false; visio.parle = (l) => { parle = l; lien?.envoie({ t: "parle", l }); if (tv()) return peintAppel(); document.querySelectorAll("#mur .tuile").forEach((e) => e.classList.toggle("parle", l.includes(e.dataset.id))); };
/* Un réglage touché s'affiche tout de suite, sans attendre la réponse du serveur. */
const dit = (o) => lien?.envoie(o) || (info("Connexion perdue. Réessaie dans un instant."), false); let touches = [];
const devance = () => { touches = touches.filter((x) => Date.now() - x.q < 1500); touches.forEach((x) => x.f()); };
const regle = (o, f) => { if (!dit(o)) return peintReglages(); touches.push({ f, q: Date.now() }); f(); document.body.dataset.amb = ambiance(S.amb); peintReglages(); };
const regleTv = (id, o, patch) => regle({ ...o, id }, () => { const e = S.ecrans?.find((x) => x.id === id); if (e) Object.assign(e, patch); });
window.__visio = visio;

/* ---- entrée ---- */
const page = (h) => { const p = $("#page"); if (p._h === h) return; p._h = h; morphe(p, h); };
const logo = '<img class="logo" src="/icons/logo.webp" alt="Visio Family par Dam" width="220" height="220">';
const refuse = (r) => { lien?.arrete(); visio.arrete(); veut = false; $("#sonne").hidden = $("#appel").hidden = true; ferme(); page(`<div class="centre">${logo}<h1>${r === "appareil" ? "Accès refusé" : r === "trop" ? "Trop d’appareils" : "Lien annulé"}</h1><p>${r === "trop" ? "Trop d’appareils utilisent ce lien. Demande à Damien d’en retirer un." : "Ce lien ne marche plus sur cet appareil. Demande un nouveau lien à Damien."}</p></div>`); };
const appareil = () => { const u = navigator.userAgent; return (/iPhone/.test(u) ? "iPhone" : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "PC Windows" : /Mac/.test(u) ? "Mac" : "Appareil") + (matchMedia("(display-mode: standalone)").matches || navigator.standalone ? " (écran d’accueil)" : ""); };
async function entre(nom) {
  let r; try { r = await poste("/api/entrer", { cle, nom, appareil: appareil() }); } catch { page(`<div class="centre">${logo}<h1>Pas de connexion</h1><p>Vérifie ton Wi-Fi ou ta 4G.</p><button class="gros" data-a="recharge">Réessayer</button></div>`); return; }
  if (r.erreur) return refuse(r.erreur);
  if (r.nouveau) { page(`<form class="centre" id="fprenom">${logo}<h1>Bienvenue</h1><label for="prenom">Ton prénom</label><input id="prenom" maxlength="24" autocomplete="given-name" required value="${esc(r.nom)}"><button class="gros">Entrer</button></form>`); return; }
  if (!lien) lien = new Lien(() => "/ws?cle=" + cle + "&v=" + VERSION, { ouvert() { dernierAuto = ""; if (veut && visio.on) lien.envoie({ t: "rejoindre", sid: moi, main }); }, etat(ok) { enLigne = ok; peintAppel(); }, recu });
}
function recu(m) {
  if (m.t === "refus") return refuse(m.r);
  if (m.t === "sig") return visio.recoit(m);
  if (m.t === "recharge") return maj.force();
  if (m.t === "reaction") return vole(m.k, m.nom); if (m.t === "photo") return photo(m); if (m.t === "deguise") return onMeDeguise(m);
  if (m.t === "code") { codes[m.id] = { c: m.c, f: Date.now() + 590000 }; return peintReglages(); }
  if (m.t === "parti") return visio.parti(m.sid);
  if (m.t === "info") { info(m.m); if (m.fin) quitte(false); return; }
  if (m.t === "mesure") { suisSon(m); visio.traine = Math.min(1500, Math.max(0, ...(m.l || []).map((x) => x.retardSon || 0))); const f = JSON.stringify((m.l || []).map((x) => [x.sid, x.l, x.h])), neuf = f !== mesureTv?.f; mesureTv = { ...m, q: Date.now(), f }; if (neuf && onglet === "ecran" && !$("#reglages").hidden) peintReglages(); return; }
  if (m.t !== "etat") return;
  maj.annonce(m.v); S = m; S.recu = Date.now(); devance(); if (S.amb) { garde("amb", S.amb); document.body.dataset.amb = ambiance(S.amb); } if (S.moi) { notifs(false); if (AUTO.on && !arme && !armer.fait) { armer.fait = true; armer(false); } } if (veut && visio.on && S.appel) visio.accorde(S.appel.gens, S.codec); peint(); if (veut) peintAppel();
}

/* ---- appel ---- */
async function rejoins(pour) {
  if (veut || occupe) return; if (!navigator.mediaDevices?.getUserMedia) return info("La visio ne marche pas dans ce navigateur. Ouvre ton lien dans Safari (iPhone) ou Chrome (Android).");
  occupe = veut = true; contexte(); moi = sid(); $("#sonne").hidden = true; sonnerie(false); peint(); peintAppel();
  try { if (await visio.demarre(moi)) lien.envoie({ t: "rejoindre", sid: moi, pour }); }
  catch (e) { veut = false; info(e?.name === "NotAllowedError" ? "La caméra ou le micro est refusé. Autorise-les dans les réglages du navigateur pour ce site, puis réessaie." : e?.name === "NotFoundError" ? "Aucune caméra ou aucun micro trouvé sur cet appareil." : "La caméra ne répond pas. Ferme l’appli qui l’utilise (WhatsApp, FaceTime…), puis réessaie."); }
  occupe = false; peint(); peintAppel();
}
function quitte(dit = true) { veut = main = vuTourne = couche = auto = tourne.vu = false; grand = ""; parle = []; if (dit) lien?.envoie({ t: "quitter" }); if (S?.appel) ignore = S.appel.sonne?.q || 0; visio.arrete(); visio.cadreur.habit(""); fermeJeu(); ferme(); peint(); }

/* volume de chaque personne : il ne bouge que si on touche son curseur */
const sons = new Map(), tv = () => (S?.ecrans || []).find((e) => e.la && e.son) || null; // l'écran qui doit jouer le son, s'il y en a un
/* Le téléphone ne se tait que si l'écran confirme qu'il joue bien le son de cette personne. */
const joues = new Map(), surTv = (id) => !!tv() && (joues.get(id) || 0) > 0;
const suisSon = (m) => { for (const l of m.l || []) { const n = joues.get(l.sid) || 0; joues.set(l.sid, l.sort ? 2 : Math.max(0, n - 1)); } };
const contexte = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume().catch(() => {}); } catch {} return ac; };
function volume(p, v) {
  const n = surTv(p.id) ? 0 : volumes[p.g.m] ?? 1, piste = p.flux.getAudioTracks()[0]; let s = sons.get(p.id);
  if (!s && n !== 1 && piste) { // l'iPhone refuse le réglage normal, et rien ne dépasse 100 % : on passe par un amplificateur
    let ok = false; if (n < 1) { v.volume = n; ok = Math.abs(v.volume - n) < 0.02; }
    if (!ok && contexte()?.state === "running") try { const src = ac.createMediaStreamSource(new MediaStream([piste])), g = ac.createGain(); src.connect(g).connect(ac.destination); s = { src, g, piste }; sons.set(p.id, s); } catch {}
  }
  if (s && s.piste !== piste && piste) { try { s.src.disconnect(); s.src = ac.createMediaStreamSource(new MediaStream([piste])); s.src.connect(s.g); s.piste = piste; } catch {} }
  if (s && ac.state === "running") { v.muted = true; s.g.gain.value = n; } else { if (s) contexte(); v.muted = n === 0; try { v.volume = Math.min(1, n); } catch {} }
}
const forme = (v) => (v?.videoWidth ? v.videoWidth / v.videoHeight : 0), MIEN = () => (S?.ecrans || []).find((e) => e.la) || null; // mon grand écran, s'il est allumé
let photoEn = 0, grand = ""; // la personne affichée en plein écran sur ce téléphone
let couche = false, auto = false, vuTourne = false;
/* Téléphone couché : la personne passe toute seule en plein écran, et revient quand on le redresse. */
function tourne(L) {
  const tactile = matchMedia("(pointer:coarse)").matches, c = innerWidth > innerHeight, petit = Math.min(innerWidth, innerHeight) < 560;
  if (c !== couche) { couche = c; if (tactile && petit) { if (c && !grand && L.length === 1) { grand = L[0].id; auto = true; } else if (!c && auto) { grand = ""; auto = false; } } }
  else if (c && tactile && petit && L.length === 1 && !grand && !tourne.vu) { grand = L[0].id; auto = true; } tourne.vu = c && L.length ? true : c ? tourne.vu : false;
  const debout = L.filter((p) => { const r = forme($(`#mur [data-id="${p.id}"] video`)); return r && r < 1; }).map((p) => p.g.nom), t = !L.length || !tactile || vuTourne ? "" : !c ? "Tournez tous votre téléphone pour le grand écran" : debout.length && petit ? `${debout.join(" et ")} : tourne${debout.length > 1 ? "z" : ""} ${debout.length > 1 ? "vos téléphones" : "ton téléphone"} aussi` : "";
  const E = $("#tourne"); E.hidden = !t; if (t) pose(E, ic("pivot", 28) + `<span>${esc(t)}</span>` + ic("croix", 22));
}
function pleinEcran() {
  const e = grand && $(`#mur [data-id="${grand}"]`); if (!e) grand = ""; $("#appel").classList.toggle("plein", !!grand); document.querySelectorAll("#mur .tuile").forEach((x) => x.classList.toggle("vedette", x === e));
  for (const p of visio.P.values()) { const v = p.id === grand || !!photoEn; if (p.g.type === "tel" && p.pc.connectionState === "connected" && !!p.demande !== v && visio.dire(p.id, { plein: v ? 1 : 0 }) !== false) p.demande = v; } // image plus nette tant qu'elle est en grand
  if (e) { const L = $("#appel").clientWidth, H = $("#appel").clientHeight, r = forme($("video", e)) || 1, k = r / (L / H); e.style.cssText = `left:0;top:0;width:${L}px;height:${H}px`; $("video", e).style.objectFit = Math.min(k, 1 / k) > 0.62 ? "cover" : "contain"; } // remplit l'écran, sauf si cela couperait trop l'image
  return !!e;
}
function dispose() { // place chaque image selon sa forme, sans marge vide
  const M = $("#mur"); if (!M) return; tourne([...visio.P.values()].filter((p) => p.g.type === "tel")); const plein = pleinEcran(), T = [...M.querySelectorAll(".tuile:not(.moi)")], m = $(".tuile.moi", M), r = forme($("video", m)) || 0.75; if (m) { const w = Math.min(120, 160 * r); m.style.cssText = T.length ? `width:${w}px;height:${w / r}px` : `aspect-ratio:${r}`; }
  if (plein) return; T.forEach((e) => ($("video", e).style.objectFit = ""));
  const c = getComputedStyle(M), x = parseFloat(c.paddingLeft), y = parseFloat(c.paddingTop), P = plan(T.map((e) => ({ id: e.dataset.id, r: forme($("video", e)) })), M.clientWidth - x * 2, M.clientHeight - y - parseFloat(c.paddingBottom), { e: 10 });
  for (const e of T) { const q = P[e.dataset.id]; e.style.cssText = `left:${q.x + x}px;top:${q.y + y}px;width:${q.l}px;height:${q.h}px`; }
}
addEventListener("resize", () => dispose());
/* Après une rotation ou le clavier, l'iPhone peut garder la page décalée : les appuis tombent alors à côté des boutons. On la remet en place. */
const cale = () => { if ((veut || !$("#reglages").hidden) && !/INPUT/.test(document.activeElement?.tagName || "") && (scrollY || scrollX || visualViewport?.offsetTop)) scrollTo(0, 0); }, recale = () => [60, 400, 1000].forEach((t) => setTimeout(cale, t));
for (const n of ["orientationchange", "resize", "focusout"]) addEventListener(n, recale); visualViewport?.addEventListener("resize", recale);
function tuile(id, nom, flux, etat, moiMeme) {
  const M = $("#mur"); let e = M.querySelector(`[data-id="${id}"]`);
  if (!e) { e = document.createElement("div"); e.className = "tuile" + (moiMeme ? " moi" : ""); e.dataset.id = id; e.innerHTML = `<video playsinline autoplay></video><b></b><i></i><s>${MAIN}</s>`; const w = $("video", e); if (moiMeme) { w.muted = true; e.dataset.a = "nu"; e.insertAdjacentHTML("beforeend", "<em>Enlever</em>"); } else { e.dataset.a = "plein"; e.setAttribute("role", "button"); e.tabIndex = 0; e.insertAdjacentHTML("beforeend", `<u>${ic("grand", 26)}</u>`); } M.append(e); w.onresize = w.onloadedmetadata = () => dispose(); }
  const v = $("video", e); if (v.srcObject !== flux) v.srcObject = flux; if (flux && v.paused) v.play().catch(() => { M.dataset.touche = "1"; });
  if (!moiMeme) e.setAttribute("aria-label", nom + " en plein écran"); $("b", e).textContent = nom; $("i", e).textContent = etat; return e;
}
function peintAppel() {
  const A = $("#appel"); A.hidden = !veut; document.body.classList.toggle("enappel", veut); if (!veut) { A.innerHTML = ""; tonalite(); return; }
  if (!$("#mur", A)) A.innerHTML = `<button id="tourne" data-a="tourneok" hidden></button><div id="mur"><div id="salon">${logo}<h2>Salle d’attente</h2><p></p><button class="vert" data-a="rappeler">Rappeler</button></div></div><p id="mot"></p><div id="enplein"><button data-a="reduire" id="reduire">${ic("petit", 28)}Réduire</button><button data-a="jeu" aria-label="S’amuser">${ic("rire", 30)}</button><button data-a="fin" class="rouge" aria-label="Raccrocher">${ic("fin", 34)}</button></div><nav id="barre"><button data-a="mic"></button><button data-a="cam"></button><button data-a="tour">${ic("tour")}<span>Retourner</span></button><button data-a="reglages">${ic("regl")}<span>Réglages</span></button><button data-a="jeu" id="bjeu"></button><button id="ranger" data-a="ranger" hidden>${ic("ecran")}<span>Écran</span></button><button data-a="fin" class="rouge">${ic("fin", 34)}<span>Raccrocher</span></button></nav>`;
  const L = [...visio.P.values()].filter((p) => p.g.type === "tel"), ecran = [...visio.gens].some((g) => g.type === "ecran" && g.m === visio.m);
  const m = tuile("moi", "Moi", visio.flux, [!visio.mic && "Micro coupé", !visio.cam && "Caméra coupée", visio.cadreur.deguise && visio.cadreur.etat === "charge" && "Déguisement en préparation…"].filter(Boolean).join(", "), true); m.classList.toggle("miroir", visio.face === "user");
  for (const p of L) { const e = tuile(p.id, p.g.nom, p.flux, visio.etat(p)); e.dataset.c = p.g.c || 0; e.classList.toggle("pause", !!p.pause); volume(p, $("video", e)); e.classList.toggle("parle", parle.includes(p.id)); e.classList.toggle("main", !!visio.gens.find((g) => g.sid === p.id)?.main); }
  m.classList.toggle("main", main); pose($("#bjeu"), main ? MAIN + "<span>Main levée</span>" : ic("rire") + "<span>S’amuser</span>"); $("#bjeu").classList.toggle("leve", main); const cj = L.map((p) => p.id + p.g.nom).join() + main + visio.cadreur.deguise; if ($("#jeu")._l !== cj) { $("#jeu")._l = cj; peintJeu(); } m.classList.toggle("costume", !!visio.cadreur.deguise); if (visio.cadreur.deguise && visio.cadreur.etat === "erreur") { visio.costume(""); info("Les déguisements ne marchent pas sur cet appareil."); } const mains = visio.gens.filter((g) => g.main && g.sid !== moi).map((g) => g.nom);
  $("#mur").querySelectorAll(".tuile").forEach((e) => { if (e.dataset.id !== "moi" && !L.some((p) => p.id === e.dataset.id)) e.remove(); }); $("#mur").dataset.n = L.length; dispose(); m.classList.toggle("parle", parle.includes("moi"));
  const ouverts = (S?.famille || []).filter((f) => f.la && f.id !== S.moi).map((f) => f.nom); $("#salon p").textContent = !visio.flux ? "Autorise la caméra et le micro" : ouverts.length ? `Appli ouverte chez ${ouverts.join(", ")}` : "Personne n’a encore ouvert l’appli";
  const E = MIEN(); $("#ranger").hidden = !E || !L.length;
  $("#mot").textContent = !enLigne ? "Connexion perdue, reprise en cours…" : !L.length ? "En attente des autres" : L.some((p) => p.lent && !p.ok) ? "Une liaison ne passe pas. Essayez tous les deux en Wi-Fi." : mains.length ? `${mains.join(" et ")} ${mains.length > 1 ? "lèvent" : "lève"} la main` : E && !E.v ? "Le grand écran a une ancienne version : ferme et rouvre son appli" : ecran ? (tv() && !L.every((p) => surTv(p.id)) ? "Le son n’arrive pas sur l’écran : il sort d’ici" : tv() ? (visio.tait ? "Les autres parlent" : "L’image et le son sont sur l’écran") : "L’image est sur l’écran, le son sort d’ici") : "";
  pose($("[data-a=mic]"), ic(visio.mic ? "mic" : "micno") + `<span>${visio.mic ? "Micro" : "Micro coupé"}</span>`); $("[data-a=mic]").classList.toggle("coupe", !visio.mic);
  pose($("[data-a=cam]"), ic(visio.cam ? "cam" : "camno") + `<span>${visio.cam ? "Caméra" : "Caméra coupée"}</span>`); $("[data-a=cam]").classList.toggle("coupe", !visio.cam);
  tonalite(); visio.ecoute(L.some((p) => surTv(p.id)) && lis("antiecho", true));
  const cur = L.map((p) => p.g.m).join(); if (!$("#reglages").hidden && onglet === "son" && $("#reglages")._l !== cur) peintReglages();
}
const FORCES = { doux: 0.35, normal: 0.8, fort: 1.6 }; let coupe = null, attend = null, ecoute = null;
const choixSon = (k, T, d) => { const v = lis(k, d); return T[v] || T[d]; };
function sonnerie(on) { // sonne et vibre seulement si l'appli est ouverte
  clearInterval(sonnerie.t); coupe?.(); coupe = null; ecoute?.(); ecoute = null; if (!on) { try { navigator.vibrate?.(0); } catch {} return; }
  const S = choixSon("sonnerie", SONNERIES, "carillon"), coup = () => { try { navigator.vibrate?.([400, 200, 400]); } catch {} if (!coupe && ac?.state === "running") coupe = joue(ac, S, FORCES[lis("force-son", "normal")]); }; contexte(); coup(); sonnerie.t = setInterval(coup, 2200);
}
function tonalite() { // ce que j'entends en attendant qu'on réponde
  const on = veut && visio.on && S?.appel?.sonne && Date.now() - S.recu + S.appel.sonne.age < 45000 && ![...visio.P.values()].some((p) => p.g.type === "tel"); if (!on) { attend?.(); attend = null; return; }
  if (!attend && ac?.state === "running") attend = joue(ac, choixSon("tonalite", TONALITES, "classique"), 0.5);
}

const codes = {}; // codes à taper sur un appareil où l'on ne peut pas envoyer le lien
const vueCode = (x) => { const k = codes[x.id]; return k && k.f > Date.now() ? `<div class="lecode"><p>Sur l’autre appareil, ouvre Chrome ou Safari et tape cette adresse :</p><b>${esc(location.host)}</b><p>Puis entre ce code. Il marche une seule fois, pendant 10 minutes :</p><strong>${k.c.slice(0, 3)} ${k.c.slice(3)}</strong><p>Ou le lien complet, à garder secret :</p><code>${esc(`${location.origin}/f/${x.cle}`)}</code></div>` : ""; };
/* ---- réponse automatique : réglée sur cet appareil, jamais à distance ---- */
const AUTO = { on: false, l: [], d: 15, nuit: true, ...lis("auto", {}) }; let arme = false, durable = false, autoAppel = null, dernierAuto = "", verrouA = null, touche = Date.now();
const nuit = () => { const h = new Date().getHours(); return AUTO.nuit && (h >= 22 || h < 8); }, nomDe = (id) => S?.famille.find((f) => f.id === id)?.nom, repondA = () => AUTO.l.filter(nomDe);
const sansGarde = () => iphone && installee; // depuis l'écran d'accueil, iPhone et iPad oublient l'accord caméra au bout d'une minute
const MOTSAFARI = "Depuis l’icône de l’écran d’accueil, l’iPad redemande la caméra à chaque appel. Ouvre plutôt ton lien dans Safari, puis dans les réglages du site mets Appareil photo et Micro sur Autoriser.";
function annonceAuto() { const l = arme && !nuit() && !document.hidden ? repondA() : [], j = JSON.stringify(l); if (S && !S.attente && j !== dernierAuto && lien?.envoie({ t: "auto", l })) dernierAuto = j; }
async function armer(geste) { // vérifie la caméra et le micro maintenant, pour ne plus rien demander au moment de l'appel
  if (!AUTO.on || arme || veut || occupe) return; try { durable = (await Promise.all(["camera", "microphone"].map((name) => navigator.permissions.query({ name })))).every((x) => x.state === "granted"); } catch { durable = false; }
  if ((!geste && !durable) || sansGarde()) return peint();
  try { const f = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }); f.getTracks().forEach((t) => t.stop()); arme = AUTO.on; } catch { if (geste) info("Autorise la caméra et le micro pour la réponse automatique."); }
  annonceAuto(); peint();
}
function regleAuto(o) { Object.assign(AUTO, o); garde("auto", AUTO); if (!AUTO.on) { arme = false; try { verrouA?.release(); } catch {} verrouA = null; } annonceAuto(); peint(); peintReglages(); }
const vueAuto = () => { const F = S.famille.filter((f) => f.id !== S.moi); return bloc("auto", "Répondre tout seul", AUTO.on ? (arme ? "Activé" : sansGarde() ? "Impossible ici" : "À confirmer") : "Non", inter("autoon", "Décrocher tout seul", AUTO.on, "Pour une tablette posée sur un meuble. À décider avec la personne chez qui elle est.")
  + (AUTO.on && sansGarde() ? `<p>${MOTSAFARI}</p>` : AUTO.on ? `<h3>Pour qui</h3>${F.map((f) => inter("autoqui", esc(f.nom), AUTO.l.includes(f.id)).replace("data-c", `data-m="${f.id}" data-c`)).join("") || "<p>Personne d’autre pour l’instant.</p>"}<h3>Au bout de</h3><div class="seg">${[10, 15, 30].map((d) => `<button data-a="autod" data-k="${d}" class="${AUTO.d === d ? "choisi" : ""}">${d} secondes</button>`).join("")}</div>${inter("autonuit", "Jamais la nuit", AUTO.nuit, "De 22 h à 8 h, il faut répondre à la main.")}<p>L’appli doit rester ouverte, tablette branchée. Dans les réglages de la tablette, mets le verrouillage automatique sur « Jamais ».</p>` : "")); };
function carteAuto() {
  if (!AUTO.on) return ""; if (sansGarde()) return `<div class="demande"><p><b>Réponse automatique impossible ici.</b> ${MOTSAFARI}</p><div><button data-a="autonon">Couper</button></div></div>`; const N = repondA().map(nomDe); if (!N.length) return `<div class="demande"><p><b>Réponse automatique</b> : choisis pour qui, dans Réglages, onglet Famille.</p></div>`;
  return arme ? `<div class="demande"><p><b>Réponse automatique activée</b> pour ${esc(N.join(", "))}${nuit() ? ". En pause jusqu’à 8 h" : ""}</p><div><button data-a="autonon">Couper</button></div></div>` : `<div class="demande"><p><b>Réponse automatique en attente</b> : un appui suffit pour la remettre en route.</p><div><button data-a="armer" class="vert">Remettre en route</button></div></div>`;
}
function compteAuto(par) { // affiché pendant que ça sonne : on voit que ça va répondre, et on peut refuser
  clearInterval(compteAuto.t); const e = $("#autoc"); if (!e || !arme || nuit() || document.hidden || !AUTO.l.includes(par)) return; const fin = Date.now() + AUTO.d * 1000;
  const tour = () => { if ($("#sonne").hidden || veut) return clearInterval(compteAuto.t); const r = Math.ceil((fin - Date.now()) / 1000); if (r > 0) { e.textContent = `Réponse automatique dans ${r} s`; return; } clearInterval(compteAuto.t); const n = nomDe(par); rejoins().then(() => { if (veut) { autoAppel = { q: Date.now() }; info(`Réponse automatique : ${n} est là.`); } }); }; tour(); compteAuto.t = setInterval(tour, 500);
}
setInterval(async () => {
  if (autoAppel) { if (!veut) autoAppel = null; else if ([...visio.P.values()].some((p) => p.g.type === "tel" && p.pc.connectionState === "connected")) autoAppel.q = Date.now(); else if (Date.now() - autoAppel.q > 20000) { autoAppel = null; quitte(); } } // plus personne en face : la caméra s'éteint toute seule
  annonceAuto(); const v = arme && !veut && !document.hidden; if (v && (!verrouA || verrouA.released)) try { verrouA = await navigator.wakeLock.request("screen"); } catch {}
  let E = $("#veille"); const dort = v && $("#sonne").hidden && $("#reglages").hidden && !$("#neuf") && Date.now() - touche > 60000; if (!dort) { E?.remove(); return; } // écran sombre avec l'heure, pour ne pas éclairer la pièce
  if (!E) { E = Object.assign(document.createElement("div"), { id: "veille" }); document.body.append(E); } const d = new Date(), h = `<div style="transform:translate(${(d.getMinutes() % 5) * 6 - 12}px,${(d.getMinutes() % 7) * 6 - 18}px)"><b>${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</b><p>${esc(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}</p><small>${nuit() ? "Réponse automatique en pause la nuit" : `Réponse automatique pour ${esc(repondA().map(nomDe).join(", "))}`}</small></div>`; pose(E, h);
}, 2000);
for (const n of ["pointerdown", "keydown"]) addEventListener(n, (e) => { touche = Date.now(); const E = $("#veille"); if (E) { E.remove(); e.preventDefault(); e.stopPropagation(); muetJusque = Date.now() + 500; } }, true);

/* ---- s'amuser ---- */
let cible = "moi";
function peintJeu() {
  const L = [...visio.P.values()].filter((p) => p.g.type === "tel"); if (cible !== "moi" && !L.some((p) => p.id === cible)) cible = "moi"; const k = cible === "moi" ? visio.cadreur.deguise : visio.P.get(cible)?.habit || "";
  morphe($("#jeu"), `<header><h2 tabindex="-1">S’amuser</h2><button data-a="fermejeu">Fermer</button></header><div class="corps"><div class="reactions">${Object.entries(REACTIONS).map(([k, [t, s]]) => `<button data-a="reagir" data-k="${k}">${s}<span>${t}</span></button>`).join("")}</div>
  <div class="deux"><button data-a="main" class="${main ? "choisi" : ""}">${MAIN}<span>${main ? "Baisser la main" : "Lever la main"}</span></button><button data-a="photo">${ic("photo")}<span>Photo de famille</span></button></div>
  <h3>Déguiser</h3><div class="gens"><button data-a="cible" data-k="moi" class="${cible === "moi" ? "choisi" : ""}">Moi</button>${L.map((p) => `<button data-a="cible" data-k="${p.id}" class="${cible === p.id ? "choisi" : ""}">${esc(p.g.nom)}</button>`).join("")}</div>
  <div class="habits">${Object.entries(ACCESSOIRES).map(([x, [t]]) => `<button data-a="habit" data-k="${x}" class="${k === x ? "choisi" : ""}"><img src="/deg/${x}.svg" alt=""><span>${t}</span></button>`).join("")}</div><button data-a="habit" data-k="">Enlever le déguisement</button>${inter("degok", "Les autres peuvent me déguiser", lis("degok", true))}</div>`);
}
const fermeJeu = () => { $("#jeu").hidden = true; if ($("#reglages").hidden) $("#fond").hidden = true; };
function onMeDeguise(m) {
  if (!veut || (m.k && !ACCESSOIRES[m.k])) return; if (!m.moi && !lis("degok", true)) return; visio.costume(m.k); peintAppel(); if (!m.moi) info(m.k ? `${m.par} t’a déguisé : ${ACCESSOIRES[m.k][0]}. Touche ta petite image pour l’enlever.` : `${m.par} a enlevé ton déguisement.`);
}
let cliche = null;
function photo(m) { // tout le monde voit le compte à rebours ; seul celui qui l'a demandée fabrique la photo, sur son téléphone
  fermeJeu(); if (m.moi) { photoEn = Date.now(); dispose(); } compte(m.nom, async () => {
    if (!m.moi || !veut) return; try { cliche = await compose(); montrePhoto(); } catch { info("La photo n’a pas marché. Réessaie."); } photoEn = 0; dispose();
  });
}
async function compose() {
  const bas = 130, I = [...document.querySelectorAll("#mur .tuile")].map((e) => ({ id: e.dataset.id, v: $("video", e), nom: e.dataset.id === "moi" ? S.nom : $("b", e).textContent, coul: S.famille.find((f) => (e.dataset.id === "moi" ? f.id === S.moi : f.nom === $("b", e).textContent))?.c || 0 })).filter((x) => x.v.videoWidth);
  const [L, H] = [[1600, 1200], [1600, 1000], [1200, 1500], [1400, 1400]].map(([l, h]) => [l, h, Object.values(plan(I.map((x) => ({ id: x.id, r: forme(x.v) })), l - 120, h - bas - 90, { e: 34 })).reduce((s, q) => s + q.l * q.h, 0) / (l * h)]).sort((a, b) => b[2] - a[2])[0]; // le format le mieux rempli
  const c = Object.assign(document.createElement("canvas"), { width: L, height: H }), g = c.getContext("2d"); g.fillStyle = "#052E35"; g.fillRect(0, 0, L, H); const a = document.body.dataset.amb; if (a !== "sobre") { const f = new Image(); f.src = `/amb/${a}.webp`; try { await f.decode(); const k = Math.max(L / f.width, H / f.height); g.drawImage(f, (L - f.width * k) / 2, (H - f.height * k) / 2, f.width * k, f.height * k); } catch {} }
  await document.fonts.load("700 40px Figtree").catch(() => {}); const P = plan(I.map((x) => ({ id: x.id, r: forme(x.v) })), L - 120, H - bas - 90, { e: 34 });
  for (const x of I) { const q = P[x.id], X = q.x + 60, Y = q.y + 60; g.fillStyle = "#fff"; g.fillRect(X - 10, Y - 10, q.l + 20, q.h + 20); g.drawImage(x.v, X, Y, q.l, q.h); g.font = "700 38px Figtree, sans-serif"; const w = g.measureText(x.nom).width + 44; g.fillStyle = ["#0060DF", "#CC3D06", "#007F49", "#B3122F", "#00737F"][x.coul]; g.fillRect(X, Y + q.h - 62, w, 62); g.fillStyle = "#fff"; g.fillText(x.nom, X + 22, Y + q.h - 18); }
  g.fillStyle = "#052E35e0"; g.fillRect(0, H - bas, L, bas); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "700 46px Figtree, sans-serif"; g.fillText("Notre photo de famille, le " + new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), L / 2, H - 48);
  const b = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92)); return { u: c.toDataURL("image/jpeg", 0.9), f: new File([b], "photo-de-famille.jpg", { type: "image/jpeg" }) };
}
function montrePhoto() { $("#photo")?.remove(); document.body.insertAdjacentHTML("beforeend", `<div id="photo" role="dialog" aria-label="Photo de famille"><img src="${cliche.u}" alt="Photo de famille"><div class="deux"><button data-a="gardephoto" class="vert">Enregistrer ou envoyer</button><button data-a="jettephoto">Fermer</button></div></div>`); }

/* ---- accueil ---- */
function peint() {
  if (!S) return;
  if (S.attente) { page(`<div class="centre">${logo}<h1>Bonjour ${esc(S.nom)}</h1><p>Damien doit accepter cet appareil. Garde cette page ouverte, elle s’ouvrira toute seule.</p><div class="points"><u></u><u></u><u></u></div></div>`); return; }
  const G = S.appel?.gens.filter((g) => g.type === "tel") || [], demandes = (S.gestion || []).flatMap((x) => x.app.filter((y) => !y.ok).map((y) => ({ ...y, vrai: y.qui, m: x.id, qui: x.nom })));
  page(`<header class="heros"><img src="/icons/logo.webp" alt="Visio Family" width="76" height="76"><h1><small>Bonjour</small>${esc(S.nom)}</h1><button class="carre" data-a="reglages" aria-label="Réglages">${ic("regl", 26)}</button></header>
  ${maj.dispo ? `<div class="demande"><p><b>Nouvelle version ${esc(maj.dispo)} disponible</b></p><div><button data-a="majfaire" class="vert">Mettre à jour</button></div></div>` : ""}
  ${carteAuto()}${carteNotif(false)}
  ${demandes.map((d) => `<div class="demande"><p><b>${esc(d.qui)}</b> veut entrer avec un nouvel appareil : ${esc(d.nom)}${d.vrai && d.vrai !== d.qui ? `. Prénom tapé : ${esc(d.vrai)}` : ""}</p><div><button data-a="accepter" data-id="${d.m}" data-app="${d.id}" class="vert">Accepter</button><button data-a="refuser" data-id="${d.m}" data-app="${d.id}">Refuser</button></div></div>`).join("")}
  <section class="liste proches"><h2>Ma famille</h2>${S.famille.filter((f) => f.id !== S.moi).map((f) => `<div class="qui"><span class="rond" data-c="${f.c || 0}" aria-hidden="true">${esc([...f.nom][0]?.toUpperCase())}</span><div><b>${esc(f.nom)}</b><small class="${G.some((g) => g.m === f.id) || f.la ? "la" : ""}">${G.some((g) => g.m === f.id) ? "En appel" : f.la ? (f.auto ? "En ligne, répond tout seul" : "En ligne") : f.joignable ? "Joignable" : "Hors ligne"}</small></div>${G.length ? "" : `<button class="video" data-a="appeler" data-id="${f.id}" aria-label="Appeler ${esc(f.nom)}">${ic("cam", 30)}</button>`}</div>`).join("") || `<p class="vide">${S.chef ? "Ajoute quelqu’un dans Réglages, onglet Famille." : "Personne d’autre pour l’instant."}</p>`}</section>
  <button class="ver" data-a="apropos">Version ${VERSION}${maj.dispo ? `, la ${esc(maj.dispo)} est disponible` : ", à jour"}</button>
  <button class="appeler" data-a="appeler">${ic("cam", 34)}<span>${G.length ? `Rejoindre l’appel<small>${esc(G.map((g) => g.nom).join(", "))}</small>` : "Appeler toute la famille"}</span></button>`);
  const n = $("#sonne"), so = S.appel?.sonne, sonne = so && !veut && !occupe && so.par !== S.moi && (!so.m || so.m === S.moi) && ignore !== so.q && Date.now() - S.recu + so.age < 60000 && !G.some((g) => g.m === S.moi);
  if (sonne && n.hidden) { n.innerHTML = `${logo}<h1>${esc(S.famille.find((f) => f.id === so.par)?.nom || "La famille")} appelle</h1><p id="autoc"></p><button class="vert" data-a="appeler">${ic("cam", 48)}Répondre</button><button data-a="ignorer">Pas maintenant</button>`; n.hidden = false; $("#veille")?.remove(); sonnerie(true); compteAuto(so.par); clearTimeout(peint.t); peint.t = setTimeout(() => peint(), 61000 - so.age); }
  if (!sonne && !n.hidden) { n.hidden = true; sonnerie(false); }
  if (!$("#reglages").hidden) peintReglages();
}

/* ---- notifications d'appel ---- */
const iphone = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), installee = matchMedia("(display-mode: standalone)").matches || !!navigator.standalone;
const peutNotif = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
async function notifs(demande) {
  if (!peutNotif()) return demande && info("Ce navigateur ne permet pas les notifications."); if (!demande && Notification.permission !== "granted") return; if (!demande && (S.push || notifs.fait)) return; notifs.fait = true;
  try {
    if (demande && (await Notification.requestPermission()) !== "granted") { info("Notifications refusées. Autorise-les dans les réglages du téléphone, à Visio Family."); return; }
    await (await caches.open("visio")).put("/_chemin", new Response(location.pathname)); await navigator.serviceWorker.register("/sw.js"); const r = await navigator.serviceWorker.ready; let s = await r.pushManager.getSubscription();
    const k = Uint8Array.from(atob(S.vapid.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); if (s && s.options?.applicationServerKey && String(new Uint8Array(s.options.applicationServerKey)) !== String(k)) { await s.unsubscribe(); s = null; }
    if (!demande && !s) return; // coupées exprès sur cet appareil
    s ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); const j = s.toJSON(); lien.envoie({ t: "push", sub: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } }); if (demande) info("C’est activé : ce téléphone te préviendra des appels.");
  } catch { if (demande) info("L’activation n’a pas marché. Ferme l’appli, rouvre-la et réessaie."); }
}
function carteNotif(tout) {
  if (S.push) return tout ? `<div class="qui"><div><b>Notifications d’appel</b><small>Activées sur cet appareil</small></div><button data-a="notifnon">Couper</button></div><button data-a="essaipush">Tester une notification</button>` : "";
  if (!tout && Date.now() - lis("plustard", 0) < 3 * 86400e3) return "";
  const t = iphone && !installee ? "Pour être prévenu quand on t’appelle, touche <b>Partager</b> en bas de Safari, puis <b>Sur l’écran d’accueil</b>. Ouvre ensuite Visio Family depuis cette icône." : peutNotif() ? "Être prévenu quand on t’appelle, même si l’appli est fermée" : ""; if (!t) return tout ? "<p>Ce navigateur ne permet pas les notifications.</p>" : "";
  return `<div class="demande"><p>${t}</p><div>${iphone && !installee ? "" : `<button data-a="notif" class="vert">Activer</button>`}${tout ? "" : `<button data-a="plustard">Plus tard</button>`}</div></div>`;
}

const notes = (H) => H.map(([v, d, L]) => `<div class="note"><b>Version ${v}</b><small>${d}</small><ul>${L.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>`).join("");

/* ---- réglages ---- */
let objs = [];
const ferme = () => { ecoute?.(); ecoute = null; if (!$("#reglages").hidden) ferme.vers?.isConnected && ferme.vers.focus({ preventScroll: true }); $("#reglages").hidden = $("#fond").hidden = true; };
const ONGLETS = [["son", "Son"], ["camera", "Caméra"], ["ecran", "Écran"], ["famille", "Famille"], ["ambiance", "Ambiance"], ["apropos", "Infos"]];
const inter = (k, t, on, d = "") => `<label class="inter"><span>${t}${d ? `<small>${d}</small>` : ""}</span><input type="checkbox" data-c="${k}" ${on ? "checked" : ""}><i></i></label>`;
const motSuivi = () => { const C = visio.cadreur; return !visio.on ? "Le suivi démarrera pendant l’appel." : C.etat === "charge" ? "Préparation du suivi, environ 10 Mo la première fois…" : C.etat === "erreur" ? "Le suivi ne marche pas sur cet appareil. Choisis Zoom à la main." : C.combien ? `Je suis ${C.combien} personne${C.combien > 1 ? "s" : ""}` : "Je cherche quelqu’un dans l’image…"; };
const bloc = (k, t, v, h, ouvert) => `<details class="bloc" data-k="${k}" ${ouvert ? "open" : ""}><summary><span>${t}</span><em>${v}</em></summary><div>${h}</div></details>`;
/* Plan du grand écran : on range les images avec le doigt, le rétro suit aussitôt. */
function placesTv(e) {
  const g = S.appel?.gens || [], T = g.filter((x) => x.type === "tel" && x.m !== S.moi), R = {}; for (const l of (mesureTv?.l || [])) { const x = g.find((y) => y.sid === l.sid); if (x && l.h) R[x.m] = l.l / l.h; }
  const L = T.map((x) => ({ id: x.m, nom: x.nom, c: x.c || 0, r: R[x.m] || 16 / 9 })); if (T.length && e.coin && e.ct === "t" && veut) L.push({ id: S.moi, nom: "Moi", c: S.famille.find((f) => f.id === S.moi)?.c || 0, r: forme($("#mur .moi video")) || 16 / 9 }); return range(L, e.ordre, (x) => x.id);
}
function plateau(e) {
  const L = placesTv(e), G = L.find((x) => x.id === e.qui) || L[0], P = plan(L, 160, 90, { e: 1.6, vue: e.vue, grand: G?.id, cote: e.cote }), b = (a, k, v, t, on) => `<button data-a="${a}" data-id="${e.id}" data-k="${v}" class="${on ? "choisi" : ""}">${t}</button>`;
  const V = { egal: "Tous pareils", petite: "Un grand, petites vignettes", moyenne: "Un grand, vignettes moyennes", seul: "Un seul" }, CT = !e.coin ? "Non" : { p: "Petite, dans un coin", m: "Moyenne, dans un coin", t: "Comme les autres" }[e.ct];
  return bloc("plan", "Disposition", V[e.vue], `${L.length ? `<div class="plan" data-id="${e.id}">${L.filter((x) => P[x.id]).map((x) => { const q = P[x.id]; return `<div data-m="${x.id}" data-c="${x.c}" style="left:${q.x / 1.6}%;top:${q.y / 0.9}%;width:${q.l / 1.6}%;height:${q.h / 0.9}%">${esc(x.nom)}</div>`; }).join("")}${e.coin && e.ct !== "t" ? `<i class="${e.pos}">Moi</i>` : ""}</div><p>${L.length > 1 ? "Glisse une image sur une autre pour les échanger. Touche une image pour la mettre en grand." : "Il faut au moins 2 images pour les ranger."}</p>` : "<p>Pendant un appel, le plan de ton grand écran s’affiche ici.</p>"}
  <div class="rangs">${b("vue", "", "egal", "Tous pareils", e.vue === "egal")}${b("vue", "", "petite", "Un grand, petites vignettes", e.vue === "petite")}${b("vue", "", "moyenne", "Un grand, vignettes moyennes", e.vue === "moyenne")}${b("vue", "", "seul", "Un seul", e.vue === "seul")}</div>
  ${["petite", "moyenne"].includes(e.vue) ? `<h3>Place des vignettes</h3><div class="seg">${b("cote", "", "g", "À gauche", e.cote === "g")}${b("cote", "", "b", "En bas", e.cote === "b")}${b("cote", "", "d", "À droite", e.cote === "d")}</div>` : ""}
  ${e.vue === "egal" ? "" : `<h3>Qui est en grand</h3><div class="rangs">${b("qui", "", "", "Celui qui parle", !e.qui)}${L.map((x) => b("qui", "", x.id, esc(x.nom), e.qui === x.id)).join("")}</div>`}
`, true) + bloc("moi", "Ma caméra sur l’écran", CT, `<div class="rangs">${b("coin", "", "non", "Non", !e.coin)}${b("coin", "", "p", "Petite, dans un coin", e.coin && e.ct === "p")}${b("coin", "", "m", "Moyenne, dans un coin", e.coin && e.ct === "m")}${b("coin", "", "t", "Comme les autres", e.coin && e.ct === "t")}</div>
  ${e.coin && e.ct !== "t" ? `<h3>Quel coin</h3><div class="rangs">${[["hg", "Haut gauche"], ["hd", "Haut droite"], ["bg", "Bas gauche"], ["bd", "Bas droite"]].map(([k, t]) => b("pos", "", k, t, e.pos === k)).join("")}</div>` : ""}`);
}
let prise = null;
document.addEventListener("pointerdown", (ev) => { const d = ev.target.closest(".plan [data-m]"); if (!d) return; ev.preventDefault(); prise = { d, x: ev.clientX, y: ev.clientY, b: false }; try { d.setPointerCapture(ev.pointerId); } catch {} });
document.addEventListener("pointermove", (ev) => { if (!prise) return; const dx = ev.clientX - prise.x, dy = ev.clientY - prise.y; if (!prise.b && Math.hypot(dx, dy) < 8) return; prise.b = true; prise.d.classList.add("tenue"); prise.d.style.transform = `translate(${dx}px,${dy}px)`; });
for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, (ev) => {
  if (!prise) return; const { d, b } = prise, pl = d.closest(".plan"), e = S?.ecrans?.find((x) => x.id === pl?.dataset.id); prise = null; d.classList.remove("tenue"); d.style.transform = ""; if (!e || n === "pointercancel") return peintReglages();
  if (!b) { const grand = e.vue !== "egal" && e.qui === d.dataset.m; const v = grand ? "egal" : e.vue === "egal" ? "petite" : e.vue, qui = grand ? "" : d.dataset.m; regleTv(e.id, { t: "vue", v, qui }, { vue: v, qui }); return; }
  const c = [...pl.querySelectorAll("[data-m]")].find((x) => { if (x === d) return false; const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; }); if (!c) return peintReglages();
  const O = placesTv(e).map((x) => x.id), i = O.indexOf(d.dataset.m), j = O.indexOf(c.dataset.m); [O[i], O[j]] = [O[j], O[i]]; const q = e.vue !== "egal" ? { qui: e.qui === O[j] ? O[i] : e.qui === O[i] ? O[j] : e.qui } : {}; regleTv(e.id, { t: "vue", ordre: O, ...q }, { ordre: O, ...q });
});
const VUES = {
  son() {
    const L = [...visio.P.values()].filter((p) => p.g.type === "tel"); $("#reglages")._l = L.map((p) => p.g.m).join();
    const E = (S.ecrans || []).filter((e) => e.la), T = tv();
    return (E.length ? `<h3>Le son sort de</h3><div class="rangs"><button data-a="sonici" class="${T ? "" : "choisi"}">Ce téléphone</button>${E.map((e) => `<button data-a="sontv" data-id="${e.id}" class="${T?.id === e.id ? "choisi" : ""}">${esc(e.nom)}</button>`).join("")}</div>${E.map((e) => `<button data-a="bip" data-id="${e.id}">Tester le son : ${esc(e.nom)}</button>`).join("")}` + (T ? inter("antiecho", "Éviter l’écho", lis("antiecho", true), "Coupe ton micro pendant que les autres parlent. Pour parler tous en même temps, choisis plutôt « Ce téléphone ».") : "") : "")
      + (L.length ? L.map((p) => { const v = Math.round((volumes[p.g.m] ?? 1) * 100); return `<label class="curseur"><span>${esc(p.g.nom)}</span><output>${v} %</output><input type="range" min="0" max="150" step="5" value="${v}" data-v="${p.g.m}"></label>`; }).join("") : `<p>Pendant un appel, chaque personne a son curseur ici.</p>`)
      + inter("agc", "Renforcer ma voix quand je suis loin", visio.agc, "Coupé par défaut : une fois allumé, le téléphone peut faire varier le volume de ta voix chez les autres.")
      + (veut ? "<p>Les sonneries se choisissent hors appel.</p>" : (() => { const R = (a, T, k, d) => `<div class="rangs">${Object.entries(T).map(([x, [t]]) => `<button data-a="${a}" data-k="${x}" class="${lis(k, d) === x ? "choisi" : ""}">${t}</button>`).join("")}</div>`, f = lis("force-son", "normal");
        return `<h3>Quand on m’appelle</h3>${R("sonnerie", SONNERIES, "sonnerie", "carillon")}<div class="seg">${[["doux", "Doux"], ["normal", "Normal"], ["fort", "Fort"]].map(([k, t]) => `<button data-a="forceson" data-k="${k}" class="${f === k ? "choisi" : ""}">${t}</button>`).join("")}</div><h3>Quand j’appelle</h3>${R("tonalite", TONALITES, "tonalite", "classique")}<p>Touche un nom pour l’écouter. Si l’appli est fermée, c’est le son de notification du téléphone.</p>`; })());
  },
  camera: () => { const z = visio.cadre === "fixe" ? visio.zoomInfo() : null, C = visio.cadreur, m = C.manuel;
    const cad = `<h3>Cadrage</h3><div class="seg">${[["fixe", "Fixe"], ["auto", "Me suivre"], ["manuel", "À la main"]].map(([k, t]) => `<button data-a="cadrage" data-k="${k}" class="${visio.cadre === k ? "choisi" : ""}">${t}</button>`).join("")}</div>`
      + (visio.cadre === "auto" ? `<p id="suivi">${esc(motSuivi())}</p><h3>Zoom le plus fort</h3><div class="seg">${[[1.6, "Doux"], [2.4, "Moyen"], [3.2, "Fort"]].map(([k, t]) => `<button data-a="force" data-k="${k}" class="${C.force === k ? "choisi" : ""}">${t}</button>`).join("")}</div>` : "")
      + (visio.cadre === "manuel" ? `<label class="curseur"><span>Zoom</span><output>${m.z.toFixed(1)} ×</output><input type="range" min="1" max="4" step="0.1" value="${m.z}" data-man="z"></label><label class="curseur"><span>Gauche, droite</span><output></output><input type="range" min="0" max="1" step="0.01" value="${m.x}" data-man="x"></label><label class="curseur"><span>Haut, bas</span><output></output><input type="range" min="0" max="1" step="0.01" value="${m.y}" data-man="y"></label>` : "");
    return cad + (z ? `<label class="curseur"><span>Zoom</span><output>${(z.v / z.min).toFixed(1)} ×</output><input type="range" min="${z.min}" max="${z.max}" step="${z.pas}" value="${z.v}" data-z="${z.min}"></label>` : "") + VUES.cotes() + (objs.length > 2 ? `<h3>Objectif</h3><div class="rangs">${objs.map((d) => `<button data-a="objectif" data-id="${esc(d.deviceId)}" class="${visio.flux?.getVideoTracks()[0]?.getSettings().deviceId === d.deviceId ? "choisi" : ""}">${esc(d.label)}</button>`).join("")}</div>` : ""); },
  cotes: () => `<h3>Côté</h3><div class="seg"><button data-a="face" data-f="user" class="${visio.face === "user" ? "choisi" : ""}">Avant</button><button data-a="face" data-f="environment" class="${visio.face !== "user" ? "choisi" : ""}">Arrière</button></div><button data-a="repare">Relancer la caméra</button><p>Pour filmer avec un autre appareil : ouvre ton lien dessus et rejoins l’appel. Il prend la place de celui-ci.</p>`,
  ecran: () => `<form id="flier"><label for="code">Code affiché sur l’écran</label><div class="ligne"><input id="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required placeholder="0000"><button class="vert">Relier</button></div></form>${(S.ecrans || []).map((e) => `<div class="qui"><div><b>${esc(e.nom)}</b><small>${e.la ? (e.v ? `Allumé et relié, version ${esc(e.v)}` : "Ancienne version : ferme et rouvre l’appli du rétro") : "Éteint"}</small></div><button data-a="delier" data-id="${e.id}">Retirer</button></div>${e.la ? `${plateau(e)}${bloc("image", "Taille et couleurs", `${e.z} %, ${{ nat: "naturelles", vif: "vives", fort: "très vives" }[e.coul] || "vives"}`, `<div class="taille"><span><b>Taille de l’image</b><small>Réduis si les bords sont coupés</small></span><button data-a="taille" data-id="${e.id}" data-z="${e.z - 2}" aria-label="Réduire" ${e.z <= 80 ? "disabled" : ""}>${ic("moins")}</button><output>${e.z} %</output><button data-a="taille" data-id="${e.id}" data-z="${e.z + 2}" aria-label="Agrandir" ${e.z >= 100 ? "disabled" : ""}>${ic("plus")}</button></div><h3>Couleurs des vidéos</h3><div class="seg">${[["nat", "Naturelles"], ["vif", "Vives"], ["fort", "Très vives"]].map(([k, t]) => `<button data-a="coul" data-id="${e.id}" data-k="${k}" class="${e.coul === k ? "choisi" : ""}">${t}</button>`).join("")}</div>`)}<button data-a="majecran" data-id="${e.id}">Mettre à jour l’écran</button>` : ""}`).join("")}<p>Sur le rétroprojecteur, ouvre l’appli Visio Family ou l’adresse <b>${esc(location.host)}/ecran</b>. Pour choisir où sort le son : onglet Son.</p>${S.chef ? inter("vp8", "Autre format d’image", S.codec === "vp8", "À essayer seulement si l’image du rétro saccade ou reste noire. Raccroche puis rappelle.") : ""}`,
  famille: () => { const la = new Set((S.appel?.gens || []).map((g) => g.m)); return (veut ? S.famille.filter((f) => f.id !== S.moi && !la.has(f.id)).map((f) => `<div class="qui"><div><b>${esc(f.nom)}</b><small>${f.la ? "Appli ouverte" : f.joignable ? "Joignable par notification" : "Appli fermée"}</small></div><button class="vert" data-a="rappeler" data-id="${f.id}" data-nom="${esc(f.nom)}">Appeler</button></div>`).join("") : "") + carteNotif(true) + vueAuto() + VUES.gens(); },
  gens: () => (S.chef ? `<form id="fcreer"><label for="nouveau">Ajouter une personne</label><div class="ligne"><input id="nouveau" maxlength="24" autocomplete="off" required placeholder="Prénom"><button class="vert">Ajouter</button></div></form><button class="bleu" data-a="majapp">Mettre à jour tous les appareils ouverts</button>` + S.gestion.map((x) => `<article><header><b>${esc(x.nom)}</b>${x.chef ? "<small>Toi</small>" : ""}</header>${x.app.map((y) => `<div class="app"><span>${esc(y.nom)}<small>${!y.ok ? "En attente de ton accord" : y.ver ? `Version ${esc(y.ver)}${neuve(VERSION, y.ver) ? ", ancienne" : ", à jour"}` : "Version inconnue"}${y.ok ? (y.la ? ", ouvert" : ", fermé") : ""}</small></span>${y.ok && y.id !== S.app ? `<button class="${y.ver && !neuve(VERSION, y.ver) ? "" : "bleu"}" data-a="majapp" data-app="${y.id}">Mettre à jour</button>` : ""}${y.ok ? "" : `<button class="vert" data-a="accepter" data-id="${x.id}" data-app="${y.id}">Accepter</button>`}${y.id === S.app ? "<small>Cet appareil</small>" : `<button data-a="refuser" data-id="${x.id}" data-app="${y.id}">${y.ok ? "Retirer" : "Refuser"}</button>`}</div>`).join("") || "<p>Pas encore entré</p>"}${x.chef ? "" : `<div class="actions"><button class="bleu" data-a="envoyer" data-id="${x.id}">Envoyer son lien</button><button data-a="code" data-id="${x.id}" class="large">Afficher un code à taper</button>${vueCode(x)}<button data-a="nouveaulien" data-id="${x.id}">Changer le lien</button><button data-a="supprimer" data-id="${x.id}">Supprimer</button></div>`}</article>`).join("") : `<p>Damien gère les personnes et les liens.</p>` + S.famille.map((f) => `<div class="qui"><div><b>${esc(f.nom)}</b></div></div>`).join("")),
  apropos: () => `<div class="version"><img src="/icons/logo.webp" alt="" width="72" height="72"><div><b>Visio Family ${VERSION}</b><small>${maj.dispo ? `Nouvelle version ${esc(maj.dispo)} disponible` : "Mise à jour automatique"}</small></div></div>${maj.dispo ? `<button class="vert" data-a="majfaire">Mettre à jour</button>` : `<button class="bleu" data-a="majcherche">Rechercher une mise à jour</button>`}<h3>Essai</h3>${VUES.essai()}<h3>Nouveautés</h3>${notes(HISTORIQUE)}`,
  ambiance: () => `<p>Le fond de ton téléphone et de ton grand écran.</p><div class="deux ambs">${AMBIANCES.map(([k, t]) => `<button data-a="amb" data-k="${k}" class="${S.amb === k ? "choisi" : ""}"><span style="background-image:url(/amb/p-${ambiance(k)}.webp)" class="${k}"></span>${t}</button>`).join("")}</div>${S.chef ? `<button class="bleu" data-a="ambtous">Mettre cette ambiance chez toute la famille</button>` : ""}<h3>Apparence</h3><div class="seg"><button data-a="theme" data-t="clair" class="${document.body.dataset.theme === "clair" ? "choisi" : ""}">Clair</button><button data-a="theme" data-t="soir" class="${document.body.dataset.theme === "soir" ? "choisi" : ""}">Soir</button></div>`,
  essai: () => `<p>Relais pour les réseaux difficiles : <b>${S.relais ? "installé" : "pas encore installé"}</b></p><pre id="chiffres">${esc(texteBilan())}</pre><button class="bleu" data-a="copier">Copier le bilan</button><p>Après l’essai, copie ce bilan et envoie-le à Claude.</p>`,
};
function peintReglages() {
  if (prise) return;
  const R = $("#reglages"), haut = $(".corps", R)?.scrollTop || 0; if (!S || S.attente) return;
  morphe(R, `<header><h2 tabindex="-1">Réglages</h2><button data-a="ferme">Fermer</button></header><div class="onglets" role="tablist">${ONGLETS.map(([k, t]) => `<button role="tab" aria-selected="${k === onglet}" data-a="onglet" data-o="${k}">${ic(k === "camera" ? "cam" : k, 26)}${t}</button>`).join("")}</div><div class="corps">${VUES[onglet]()}</div>`); $(".corps", R).scrollTop = haut;
}
function texteBilan() {
  const l = [`Visio Family ${VERSION}, ${appareil()}, ${new Date().toLocaleString("fr-FR")}`, `Écran gardé allumé : ${visio.verrouOk ? "oui" : visio.on ? "non pris en charge" : "à voir en appel"}`];
  if (tv() && visio.compte) l.push(`Son sur l’écran, éviter l’écho ${lis("antiecho", true) ? "allumé" : "coupé"}, mon micro ouvert ${Math.round((100 * (visio.ouvert || 0)) / visio.compte)} % du temps${visio.mic ? "" : ", MICRO COUPÉ"}`); if (visio.cadreur.deguise) l.push(`Déguisement : ${visio.cadreur.deguise}, têtes vues ${visio.cadreur.tetes?.length || 0}, calcul ${visio.cadreur.ms || "?"} ms`); if (AUTO.on) l.push(`Réponse automatique : ${arme ? "prête" : "attend un appui"}, ${repondA().length} personne(s), ${durable ? "autorisation gardée" : "autorisation à redonner à chaque ouverture"}`); if (repeches) l.push(`Appuis rattrapés : ${repeches}`); if (!bilan.length) { const d = lis("bilan", ""); l.push(d ? "\nDernier appel :\n" + d : "Lance un appel pour voir les mesures."); } if (visio.on) l.push(`Cadrage : ${visio.cadre}${visio.cadre === "auto" ? ", " + motSuivi() + (visio.cadreur.pourquoi ? ` (${visio.cadreur.pourquoi})` : "") : ""}`);
  for (const m of bilan) l.push(`${m.type === "ecran" ? (visio.P.get(m.sid)?.g.m === S?.moi ? "Vers mon écran" : "Vers l’écran de l’autre maison") : m.nom} : ${m.etat}, délai ${m.delai ?? "?"} ms, ${m.relais ? "par le relais" : "liaison directe"}`, m.l ? `  reçu ${m.l}x${m.h}, ${m.ips} images/s, ${m.kbps} kb/s, perte ${m.perte} %, ${m.codec}, retard image ${m.retard ?? "?"} ms, son ${m.retardSon ?? "?"} ms${m.audio === undefined || surTv(m.sid) ? "" : m.voix ? ", son reçu" : m.audio ? ", son reçu mais silencieux" : ", AUCUN SON REÇU"}` : "", m.el ? `  envoyé ${m.el}x${m.eh}, ${m.eips} images/s, ${m.ekbps} kb/s, ${m.ecodec}${m.frein && m.frein !== "none" ? ", limité par " + (m.frein === "cpu" ? "le téléphone" : "le réseau") : ""}` : "");
  if (mesureTv && Date.now() - mesureTv.q < 15000) { l.push(`Écran « ${mesureTv.ecran} » (${mesureTv.info})`); for (const m of mesureTv.l) l.push(`  ${m.nom} : ${m.etat}${m.noir ? `, RIEN À L’ÉCRAN (${m.kbps || 0} kb/s reçus, ${m.decodees || 0} images décodées)` : ""}, ${m.l || 0}x${m.h || 0}, ${m.ips ?? 0} images/s, ${m.jetees ?? 0} perdues, ${tv() && visio.P.has(m.sid) ? `son ${m.sort ? (m.voix ? "joué, avec du bruit dedans" : "joué, mais silencieux") : m.bloque ? "BLOQUÉ par l’écran" : m.audio ? "reçu mais pas joué" : "PAS REÇU"}, ` : ""}décodage ${m.decode ?? "?"} ms, ${m.codec || "?"}, qualité ${m.niveau || 1} sur 4, retard image ${m.retard ?? "?"} ms, son ${m.retardSon ?? "?"} ms`); }
  if (visio.refaits) l.push(`Liaisons refaites pour retard : ${visio.refaits}`);
  return l.filter(Boolean).join("\n");
}
setInterval(async () => { if (veut && visio.on) { bilan = await visio.mesures(); if (bilan.some((m) => m.type === "tel" && m.etat === "connected")) garde("bilan", texteBilan()); } if ($("#suivi")) $("#suivi").textContent = motSuivi(); if ($("#chiffres")) $("#chiffres").textContent = texteBilan(); if (veut) peintAppel(); }, 2000);

const copie = async (t) => { try { await navigator.clipboard.writeText(t); info("Copié."); } catch { prompt("Copie ce texte :", t); } };
const ACTIONS = {
  code: (b) => dit({ t: "code", id: b.dataset.id }),
  armer: () => armer(true), autonon: () => regleAuto({ on: false }), autod: (b) => regleAuto({ d: +b.dataset.k }),
  sonnerie(b) { garde("sonnerie", b.dataset.k); essaie(SONNERIES[b.dataset.k], FORCES[lis("force-son", "normal")]); if (b.dataset.k === "aucune") try { navigator.vibrate?.([400, 200, 400]); } catch {} }, forceson(b) { garde("force-son", b.dataset.k); essaie(choixSon("sonnerie", SONNERIES, "carillon"), FORCES[b.dataset.k]); }, tonalite(b) { garde("tonalite", b.dataset.k); essaie(TONALITES[b.dataset.k], 0.5); },
  jeu() { peintJeu(); $("#jeu").hidden = $("#fond").hidden = false; }, fermejeu: () => fermeJeu(), reagir(b) { if (dit({ t: "reaction", k: b.dataset.k })) fermeJeu(); }, cible(b) { cible = b.dataset.k; peintJeu(); }, photo: () => dit({ t: "photo" }),
  habit(b) { const k = b.dataset.k; if (cible === "moi") { visio.costume(k); peintAppel(); } else { const p = visio.P.get(cible); if (p && dit({ t: "deguise", pour: cible, k })) { p.habit = k; info(k ? `${p.g.nom} : ${ACCESSOIRES[k][0]}. Cela peut prendre quelques secondes.` : `Déguisement enlevé pour ${p.g.nom}.`); } } peintJeu(); },
  nu() { if (visio.cadreur.deguise) { visio.costume(""); peintAppel(); } }, jettephoto() { $("#photo")?.remove(); cliche = null; },
  async gardephoto() { if (!cliche) return; if (navigator.canShare?.({ files: [cliche.f] })) try { return await navigator.share({ files: [cliche.f] }); } catch (e) { if (e.name === "AbortError") return; } const a = Object.assign(document.createElement("a"), { href: cliche.u, download: cliche.f.name }); a.click(); },
  recharge: () => location.reload(), appeler: (b) => rejoins(b.dataset.id), rappeler: (b) => { dit({ t: "rappeler", pour: b.dataset.id }); info(b.dataset.nom ? `Ça sonne chez ${b.dataset.nom}.` : "Ça sonne."); },
  apropos() { onglet = "apropos"; ACTIONS.reglages(); }, vu() { $("#neuf")?.remove(); }, majapp(b) { dit({ t: "majapp", app: b.dataset.app || "" }); },
  notif: () => notifs(true), notifnon() { dit({ t: "push" }); navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => s?.unsubscribe()).catch(() => {}); }, essaipush: () => dit({ t: "essaipush" }), plustard() { garde("plustard", Date.now()); peint(); },
  async objectif(b) { if (await visio.retourne(b.dataset.id)) garde("face", visio.face); else info("Cet objectif ne répond pas."); peintReglages(); }, fin: () => quitte(), ferme, reglages() { ferme.vers = document.activeElement; $("#reglages").hidden = $("#fond").hidden = false; peintReglages(); $("#reglages h2").focus({ preventScroll: true }); }, onglet(b) { onglet = b.dataset.o; peintReglages(); if (onglet === "camera" && visio.on) visio.objectifs().then((l) => { objs = l; if (onglet === "camera") peintReglages(); }); $("#reglages .corps").scrollTop = 0; },
  plein(b) { grand = grand ? "" : b.dataset.id; auto = false; dispose(); }, reduire() { grand = ""; auto = false; dispose(); }, tourneok() { vuTourne = true; dispose(); },
  main() { main = !main; dit({ t: "main", on: main }); peintAppel(); },
  mic() { visio.mic = !visio.mic; visio.applique(); peintAppel(); }, cam() { visio.cam = !visio.cam; visio.applique(); peintAppel(); },
  async tour() { if (!(await visio.retourne())) info("L’autre caméra ne répond pas."); garde("face", visio.face); }, async face(b) { if (visio.face !== b.dataset.f) { if (visio.on) await ACTIONS.tour(); else { visio.face = b.dataset.f; garde("face", visio.face); } } peintReglages(); }, repare: () => visio.on ? visio.repareCamera(true) : info("À utiliser pendant un appel."),
  ignorer() { ignore = S.appel?.sonne?.q || 0; peint(); }, theme(b) { theme(b.dataset.t); garde("theme", b.dataset.t); peintReglages(); }, copier: () => copie(texteBilan()),
  accepter: (b) => dit({ t: "accepter", id: b.dataset.id, app: b.dataset.app }), refuser: (b) => dit({ t: "refuser", id: b.dataset.id, app: b.dataset.app }),
  async majcherche(b) { b.textContent = "Recherche…"; const x = await maj.cherche(); info(x === "neuve" ? "Nouvelle version trouvée." : x === "ajour" ? "Tu as déjà la dernière version." : "Pas de connexion. Réessaie."); peintReglages(); }, majfaire: () => veut ? info("La mise à jour se fera après l’appel.") : location.reload(),
  vue: (b) => regleTv(b.dataset.id, { t: "vue", v: b.dataset.k }, { vue: b.dataset.k }), coul: (b) => regleTv(b.dataset.id, { t: "vue", coul: b.dataset.k }, { coul: b.dataset.k }), qui: (b) => regleTv(b.dataset.id, { t: "vue", qui: b.dataset.k }, { qui: b.dataset.k }), cote: (b) => regleTv(b.dataset.id, { t: "vue", cote: b.dataset.k }, { cote: b.dataset.k }), pos: (b) => regleTv(b.dataset.id, { t: "coin", pos: b.dataset.k }, { pos: b.dataset.k }), ranger() { onglet = "ecran"; ACTIONS.reglages(); const p = $("#reglages .plan"); if (p) $("#reglages .corps").scrollTop = p.offsetTop - $("#reglages .corps").offsetTop - 44; },
  async cadrage(b) { const p = visio.cadrage(b.dataset.k); garde("cadre", visio.cadre); peintReglages(); await p; peintReglages(); }, force(b) { visio.cadreur.force = +b.dataset.k; garde("force", +b.dataset.k); peintReglages(); }, coin(b) { const k = b.dataset.k, on = k !== "non"; regleTv(b.dataset.id, { t: "coin", on, ct: k }, { coin: on, ct: on ? k : "p" }); },
  amb(b) { const v = b.dataset.k; regle({ t: "ambiance", v }, () => (S.amb = v)); }, ambtous() { dit({ t: "ambiance", v: S.amb, tous: true }); info("Toute la famille a cette ambiance."); },
  sontv(b) { const id = b.dataset.id; regle({ t: "sonecran", id, on: true }, () => S.ecrans.forEach((e) => (e.son = e.id === id))); }, sonici() { const e = tv(); if (e) regle({ t: "sonecran", id: e.id, on: false }, () => S.ecrans.forEach((x) => (x.son = false))); },
  taille: (b) => regleTv(b.dataset.id, { t: "taille", z: +b.dataset.z }, { z: +b.dataset.z }), bip(b) { if (dit({ t: "bip", id: b.dataset.id })) info("Tu dois entendre 3 notes sur l’écran. Sinon, monte le volume du rétro."); }, majecran(b) { dit({ t: "majecran", id: b.dataset.id }); info("L’écran se recharge."); },
  delier: (b) => sur(b, () => dit({ t: "delier", id: b.dataset.id })), nouveaulien: (b) => sur(b, () => dit({ t: "nouveaulien", id: b.dataset.id }), "L’ancien lien s’arrête. Toucher encore pour confirmer"), supprimer: (b) => sur(b, () => dit({ t: "supprimer", id: b.dataset.id })),
  async envoyer(b) { const x = S.gestion.find((y) => y.id === b.dataset.id), u = `${location.origin}/f/${x.cle}`, t = `Bonjour ${x.nom}, voici ton lien personnel pour nos appels vidéo. Garde-le, c’est toujours le même, et ne le donne à personne.`; if (navigator.share) try { return await navigator.share({ text: t, url: u }); } catch (e) { if (e.name === "AbortError") return; } copie(t + "\n" + u); },
};
const essaie = async (S, v) => { ecoute?.(); ecoute = null; peintReglages(); const C = contexte(); try { if (C && C.state !== "running") await C.resume(); } catch {} if (C?.state === "running") ecoute = joue(C, S, v, false); };
const sur = (b, f, t = "Toucher encore pour confirmer") => { if (b.dataset.sur) return f(); b.dataset.sur = 1; const v = b.textContent; b.textContent = t; b.classList.add("rouge"); setTimeout(() => { if (b.isConnected) { delete b.dataset.sur; b.textContent = v; b.classList.remove("rouge"); } }, 4000); };
/* Un appui dont le navigateur perd le « clic » est quand même pris en compte. */
let appui = null, rattrape = 0;
document.addEventListener("pointerdown", (e) => { const b = e.target.closest?.("[data-a]"); appui = b && e.isPrimary ? { b, d: JSON.stringify(b.dataset), x: e.clientX, y: e.clientY, q: Date.now() } : null; }, true);
document.addEventListener("pointercancel", () => (appui = null), true); // le doigt fait défiler la page
document.addEventListener("pointerup", (e) => { const p = appui; appui = null; if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 14 || Date.now() - p.q > 900) return;
  clearTimeout(rattrape); rattrape = setTimeout(() => { rattrape = 0; const b = p.b.isConnected ? p.b : document.elementFromPoint(p.x, p.y)?.closest("[data-a]"); if (!b || b.disabled || JSON.stringify(b.dataset) !== p.d) return; muetJusque = Date.now() + 500; repeches++; ACTIONS[b.dataset.a]?.(b); }, 90); }, true);
let muetJusque = 0, repeches = 0;
document.addEventListener("click", (e) => { clearTimeout(rattrape); rattrape = 0; if (e.isTrusted && Date.now() < muetJusque) { e.preventDefault(); e.stopPropagation(); } }, true);
document.addEventListener("click", (e) => { contexte(); if (e.target.id === "fond") return fermeJeu(), ferme(); const b = e.target.closest("[data-a]"); if (b) ACTIONS[b.dataset.a]?.(b); if ($("#mur")?.dataset.touche) { delete $("#mur").dataset.touche; $("#mur").querySelectorAll("video").forEach((v) => v.play().catch(() => {})); } });
document.addEventListener("touchstart", () => {}, { passive: true }); // sans cela, l'iPhone ne montre pas qu'un bouton est enfoncé
document.addEventListener("keydown", (e) => { if (e.key === "Escape") !$("#reglages").hidden ? ferme() : grand && ACTIONS.reduire(); if (e.key === "Enter" && e.target.matches?.(".tuile[data-a]")) ACTIONS.plein(e.target); });
document.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target.id;
  if (f === "fprenom") { const n = $("#prenom").value.trim(); if (n) entre(n); }
  if (f === "flier") { lien.envoie({ t: "lier", code: $("#code").value.trim(), nom: "Écran du salon" }); $("#code").value = ""; $("#code").blur(); }
  if (f === "fcreer") { lien.envoie({ t: "creer", nom: $("#nouveau").value.trim() }); $("#nouveau").value = ""; $("#nouveau").blur(); }
});
document.addEventListener("input", (e) => { if (e.target.dataset?.man) { const k = e.target.dataset.man, m = visio.cadreur.manuel; m[k] = +e.target.value; if (k === "z") e.target.parentNode.querySelector("output").textContent = m.z.toFixed(1) + " ×"; return; } if (e.target.dataset?.z) { visio.zoome(+e.target.value); e.target.parentNode.querySelector("output").textContent = (e.target.value / e.target.dataset.z).toFixed(1) + " ×"; return; } const m = e.target.dataset?.v; if (!m) return; volumes[m] = e.target.value / 100; garde("volumes", volumes); e.target.parentNode.querySelector("output").textContent = e.target.value + " %"; contexte(); peintAppel(); const e2 = tv(); if (e2) { clearTimeout(info.v); info.v = setTimeout(() => lien.envoie({ t: "volecran", id: e2.id, m, n: Math.min(1, volumes[m]) }), 200); } });
document.addEventListener("change", async (e) => { const c = e.target.dataset?.c; if (c === "agc") { visio.agc = e.target.checked; garde("agc", visio.agc); if (visio.on) await visio.repareCamera(true); } if (c === "autoon") { regleAuto({ on: e.target.checked }); if (AUTO.on) await armer(true); peintReglages(); } if (c === "autonuit") regleAuto({ nuit: e.target.checked }); if (c === "autoqui") { const m = e.target.dataset.m; regleAuto({ l: e.target.checked ? [...new Set([...AUTO.l, m])] : AUTO.l.filter((x) => x !== m) }); } if (c === "degok") garde("degok", e.target.checked); if (c === "antiecho") { garde("antiecho", e.target.checked); peintAppel(); } if (c === "vp8") lien.envoie({ t: "codec", v: e.target.checked ? "vp8" : "auto" }); });
addEventListener("pagehide", (e) => { if (veut && !e.persisted) lien?.envoie({ t: "quitter" }); });
const maj = new Maj({ libre: () => !veut && !occupe && !(arme && !durable) && $("#sonne").hidden && !/INPUT/.test(document.activeElement?.tagName || "") && $("#reglages").hidden, change: () => { peint(); if (onglet === "apropos" && !$("#reglages").hidden) peintReglages(); } });
{ const vue = lis("vue", ""), H = vue ? HISTORIQUE.filter(([v]) => neuve(v, vue)) : []; // après une mise à jour : ce qui a changé depuis la dernière ouverture
  if (H.length) document.body.insertAdjacentHTML("beforeend", `<div id="neuf" role="dialog" aria-label="Nouveautés"><div><h2>Visio Family est à jour</h2><div class="corps">${notes(H)}</div><button class="gros" data-a="vu">D’accord</button></div></div>`); }
garde("vue", VERSION);
entre("");
