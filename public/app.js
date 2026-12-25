import { MAIN, $, esc, lis, garde, sid, poste, Lien } from "./commun.js";
import { Visio } from "./visio.js";
import { VERSION, HISTORIQUE } from "./version.js";
import { plan, range } from "./plan.js";
import { AMBIANCES, ambiance } from "./ambiance.js";
import { Maj, neuve } from "./maj.js";

const cle = location.pathname.split("/")[2] || "";
let S = null, lien = null, enLigne = false, onglet = "son", moi = "", veut = false, ignore = 0, mesureTv = null, bilan = [], occupe = false;
const volumes = lis("volumes", {}); let ac = null;
const ICONES = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>', micno: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3M3 3l18 18"/>',
  cam: '<rect x="2.500" y="6.500" width="12.500" height="11" rx="2.500"/><path d="M15 11l6-3.500v9L15 13"/>', camno: '<rect x="2.500" y="6.500" width="12.500" height="11" rx="2.500"/><path d="M15 11l6-3.500v9L15 13M3 3l18 18"/>',
  tour: '<path d="M4 12a8 8 0 0113.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 01-13.700 5.600L4 15.500M4 20v-4.500h4.500"/>', regl: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>',
  fin: '<path fill="currentColor" d="M3 15.500c-.8-2 .2-4 2-5 4.500-2.300 9.500-2.300 14 0 1.800 1 2.800 3 2 5l-4.500-.8-.6-2.700c-2.500-.9-5.300-.9-7.800 0l-.6 2.700z"/>',
};
const ic = (k, t = 28) => `<svg aria-hidden="true" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[k]}</svg>`;
const info = (t) => { const e = $("#info"); e.textContent = t; e.classList.add("vu"); clearTimeout(info.t); info.t = setTimeout(() => e.classList.remove("vu"), 6000); };
const theme = (t) => { document.body.dataset.theme = t; $("meta[name=theme-color]").content = t === "soir" ? "#0E2226" : "#EAF0F5"; };
theme(lis("theme", "clair")); document.body.dataset.amb = ambiance(lis("amb", "saison"));

const visio = new Visio({ envoie: (o) => lien?.envoie(o), change: () => peintAppel(), ice: () => poste("/api/ice", { cle }) });
visio.agc = lis("agc", false); visio.face = lis("face", "user"); visio.cadre = lis("cadre", "fixe"); visio.cadreur.force = lis("force", 2.4);
visio.fermee = (id) => { const s = sons.get(id); if (s) { try { s.src.disconnect(); s.g.disconnect(); } catch {} sons.delete(id); } };
let parle = [], main = false; visio.parle = (l) => { parle = l; lien?.envoie({ t: "parle", l }); peintAppel(); };
window.__visio = visio;

/* ---- entrée ---- */
const page = (h) => { const p = $("#page"); if (p._h === h) return false; p._h = h; p.innerHTML = h; return true; };
const logo = '<img class="logo" src="/icons/logo.webp" alt="Visio Family par Dam" width="220" height="220">';
const refuse = (r) => { lien?.arrete(); visio.arrete(); veut = false; $("#sonne").hidden = $("#appel").hidden = true; ferme(); page(`<div class="centre">${logo}<h1>${r === "appareil" ? "Accès refusé" : r === "trop" ? "Trop d’appareils" : "Lien annulé"}</h1><p>${r === "trop" ? "Trop d’appareils utilisent ce lien. Demande à Damien d’en retirer un." : "Ce lien ne marche plus sur cet appareil. Demande un nouveau lien à Damien."}</p></div>`); };
const appareil = () => { const u = navigator.userAgent; return (/iPhone/.test(u) ? "iPhone" : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "PC Windows" : /Mac/.test(u) ? "Mac" : "Appareil") + (matchMedia("(display-mode: standalone)").matches || navigator.standalone ? " (écran d’accueil)" : ""); };
async function entre(nom) {
  let r; try { r = await poste("/api/entrer", { cle, nom, appareil: appareil() }); } catch { page(`<div class="centre">${logo}<h1>Pas de connexion</h1><p>Vérifie ton Wi-Fi ou ta 4G.</p><button class="gros" data-a="recharge">Réessayer</button></div>`); return; }
  if (r.erreur) return refuse(r.erreur);
  if (r.nouveau) { page(`<form class="centre" id="fprenom">${logo}<h1>Bienvenue</h1><label for="prenom">Ton prénom</label><input id="prenom" maxlength="24" autocomplete="given-name" required value="${esc(r.nom)}"><button class="gros">Entrer</button></form>`); return; }
  if (!lien) lien = new Lien(() => "/ws?cle=" + cle + "&v=" + VERSION, { ouvert() { if (veut && visio.on) lien.envoie({ t: "rejoindre", sid: moi, main }); }, etat(ok) { enLigne = ok; peintAppel(); }, recu });
}
function recu(m) {
  if (m.t === "refus") return refuse(m.r);
  if (m.t === "sig") return visio.recoit(m);
  if (m.t === "recharge") return maj.force();
  if (m.t === "parti") return visio.parti(m.sid);
  if (m.t === "info") { info(m.m); if (m.fin) quitte(false); return; }
  if (m.t === "mesure") { const f = JSON.stringify((m.l || []).map((x) => [x.sid, x.l, x.h])), neuf = f !== mesureTv?.f; mesureTv = { ...m, q: Date.now(), f }; if (neuf && onglet === "ecran" && !$("#reglages").hidden && !/INPUT/.test(document.activeElement?.tagName || "")) peintReglages(); return; }
  if (m.t !== "etat") return;
  maj.annonce(m.v); S = m; S.recu = Date.now(); if (S.amb) { garde("amb", S.amb); document.body.dataset.amb = ambiance(S.amb); } if (S.moi) notifs(false); if (veut && visio.on && S.appel) visio.accorde(S.appel.gens, S.codec); peint(); if (veut) peintAppel();
}

/* ---- appel ---- */
async function rejoins(pour) {
  if (veut || occupe) return; if (!navigator.mediaDevices?.getUserMedia) return info("La visio ne marche pas dans ce navigateur. Ouvre ton lien dans Safari (iPhone) ou Chrome (Android).");
  occupe = veut = true; contexte(); moi = sid(); $("#sonne").hidden = true; sonnerie(false); peint(); peintAppel();
  try { if (await visio.demarre(moi)) lien.envoie({ t: "rejoindre", sid: moi, pour }); }
  catch (e) { veut = false; info(e?.name === "NotAllowedError" ? "La caméra ou le micro est refusé. Autorise-les dans les réglages du navigateur pour ce site, puis réessaie." : e?.name === "NotFoundError" ? "Aucune caméra ou aucun micro trouvé sur cet appareil." : "La caméra ne répond pas. Ferme l’appli qui l’utilise (WhatsApp, FaceTime…), puis réessaie."); }
  occupe = false; peint(); peintAppel();
}
function quitte(dit = true) { veut = main = false; parle = []; if (dit) lien?.envoie({ t: "quitter" }); if (S?.appel) ignore = S.appel.sonne?.q || 0; visio.arrete(); ferme(); peint(); }

/* volume de chaque personne : il ne bouge que si on touche son curseur */
const sons = new Map(), tv = () => (S?.ecrans || []).find((e) => e.la && e.son) || null; // l'écran qui joue le son, s'il y en a un
const contexte = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume().catch(() => {}); } catch {} return ac; };
function volume(p, v) {
  const n = tv() ? 0 : volumes[p.g.m] ?? 1, piste = p.flux.getAudioTracks()[0]; let s = sons.get(p.id);
  if (!s && n !== 1 && piste) { // l'iPhone refuse le réglage normal, et rien ne dépasse 100 % : on passe par un amplificateur
    let ok = false; if (n < 1) { v.volume = n; ok = Math.abs(v.volume - n) < 0.02; }
    if (!ok && contexte()?.state === "running") try { const src = ac.createMediaStreamSource(new MediaStream([piste])), g = ac.createGain(); src.connect(g).connect(ac.destination); s = { src, g, piste }; sons.set(p.id, s); } catch {}
  }
  if (s && s.piste !== piste && piste) { try { s.src.disconnect(); s.src = ac.createMediaStreamSource(new MediaStream([piste])); s.src.connect(s.g); s.piste = piste; } catch {} }
  if (s && ac.state === "running") { v.muted = true; s.g.gain.value = n; } else { if (s) contexte(); v.muted = n === 0; try { v.volume = Math.min(1, n); } catch {} }
}
const forme = (v) => (v?.videoWidth ? v.videoWidth / v.videoHeight : 0), MIEN = () => (S?.ecrans || []).find((e) => e.la) || null; // mon grand écran, s'il est allumé
function dispose() { // place chaque image selon sa forme, sans marge vide
  const M = $("#mur"); if (!M) return; const T = [...M.querySelectorAll(".tuile:not(.moi)")], m = $(".tuile.moi", M), r = forme($("video", m)) || 0.75; if (m) { const w = Math.min(120, 160 * r); m.style.cssText = T.length ? `width:${w}px;height:${w / r}px` : `aspect-ratio:${r}`; }
  const c = getComputedStyle(M), x = parseFloat(c.paddingLeft), y = parseFloat(c.paddingTop), P = plan(T.map((e) => ({ id: e.dataset.id, r: forme($("video", e)) })), M.clientWidth - x * 2, M.clientHeight - y - parseFloat(c.paddingBottom), { e: document.body.dataset.amb === "sobre" ? 8 : 36 });
  for (const e of T) { const q = P[e.dataset.id]; e.style.cssText = `left:${q.x + x}px;top:${q.y + y}px;width:${q.l}px;height:${q.h}px`; }
}
addEventListener("resize", () => dispose());
function tuile(id, nom, flux, etat, moiMeme) {
  const M = $("#mur"); let e = M.querySelector(`[data-id="${id}"]`);
  if (!e) { e = document.createElement("div"); e.className = "tuile" + (moiMeme ? " moi" : ""); e.dataset.id = id; e.innerHTML = `<video playsinline autoplay></video><b></b><i></i><s>${MAIN}</s>`; const w = $("video", e); if (moiMeme) w.muted = true; M.append(e); w.onresize = w.onloadedmetadata = () => dispose(); }
  const v = $("video", e); if (v.srcObject !== flux) v.srcObject = flux; if (flux && v.paused) v.play().catch(() => { M.dataset.touche = "1"; });
  $("b", e).textContent = nom; $("i", e).textContent = etat; return e;
}
function peintAppel() {
  const A = $("#appel"); A.hidden = !veut; document.body.classList.toggle("enappel", veut); if (!veut) { A.innerHTML = ""; return; }
  if (!$("#mur", A)) A.innerHTML = `<div id="mur"><div id="salon">${logo}<h2>Salle d’attente</h2><p></p><button class="vert" data-a="rappeler">Rappeler</button></div></div><p id="mot"></p><button id="ranger" data-a="ranger" hidden>Ranger le grand écran</button><nav id="barre"><button data-a="mic"></button><button data-a="cam"></button><button data-a="tour">${ic("tour")}<span>Retourner</span></button><button data-a="reglages">${ic("regl")}<span>Réglages</span></button><button data-a="main"></button><button data-a="fin" class="rouge">${ic("fin", 34)}<span>Raccrocher</span></button></nav>`;
  const L = [...visio.P.values()].filter((p) => p.g.type === "tel"), ecran = [...visio.gens].some((g) => g.type === "ecran" && g.m === visio.m);
  const m = tuile("moi", "Moi", visio.flux, [!visio.mic && "Micro coupé", !visio.cam && "Caméra coupée"].filter(Boolean).join(", "), true); m.classList.toggle("miroir", visio.face === "user");
  for (const p of L) { const c = p.pc.connectionState, e = tuile(p.id, p.g.nom, p.flux, c === "connected" ? "" : p.ok ? "Reconnexion…" : p.lent ? "Liaison impossible" : "Connexion…"); volume(p, $("video", e)); e.classList.toggle("parle", parle.includes(p.id)); e.classList.toggle("main", !!visio.gens.find((g) => g.sid === p.id)?.main); }
  m.classList.toggle("main", main); $("[data-a=main]").innerHTML = MAIN + `<span>${main ? "Baisser" : "Lever la main"}</span>`; $("[data-a=main]").classList.toggle("leve", main); const mains = visio.gens.filter((g) => g.main && g.sid !== moi).map((g) => g.nom);
  $("#mur").querySelectorAll(".tuile").forEach((e) => { if (e.dataset.id !== "moi" && !L.some((p) => p.id === e.dataset.id)) e.remove(); }); $("#mur").dataset.n = L.length; dispose(); m.classList.toggle("parle", parle.includes("moi"));
  const ouverts = (S?.famille || []).filter((f) => f.la && f.id !== S.moi).map((f) => f.nom); $("#salon p").textContent = !visio.flux ? "Autorise la caméra et le micro" : ouverts.length ? `Appli ouverte chez ${ouverts.join(", ")}` : "Personne n’a encore ouvert l’appli";
  const E = MIEN(); $("#ranger").hidden = !E || !L.length;
  $("#mot").textContent = !enLigne ? "Connexion perdue, reprise en cours…" : !L.length ? "En attente des autres" : L.some((p) => p.lent && !p.ok) ? "Une liaison ne passe pas. Essayez tous les deux en Wi-Fi." : mains.length ? `${mains.join(" et ")} ${mains.length > 1 ? "lèvent" : "lève"} la main` : E && !E.v ? "Le grand écran a une ancienne version : ferme et rouvre son appli" : ecran ? (tv() ? (visio.tait ? "Les autres parlent" : "L’image et le son sont sur l’écran") : "L’image est sur l’écran, le son sort d’ici") : "";
  $("[data-a=mic]").innerHTML = ic(visio.mic ? "mic" : "micno") + `<span>${visio.mic ? "Micro" : "Micro coupé"}</span>`; $("[data-a=mic]").classList.toggle("coupe", !visio.mic);
  $("[data-a=cam]").innerHTML = ic(visio.cam ? "cam" : "camno") + `<span>${visio.cam ? "Caméra" : "Caméra coupée"}</span>`; $("[data-a=cam]").classList.toggle("coupe", !visio.cam);
  visio.ecoute(!!tv() && lis("antiecho", true));
  const cur = L.map((p) => p.g.m).join(); if (!$("#reglages").hidden && onglet === "son" && $("#reglages")._l !== cur) peintReglages();
}
function sonnerie(on) { // sonne et vibre seulement si l'appli est ouverte
  clearInterval(sonnerie.t); if (!on) { try { navigator.vibrate?.(0); } catch {} return; }
  const coup = () => { try { navigator.vibrate?.([400, 200, 400]); } catch {} if (ac?.state !== "running") return; [0, 0.35].forEach((d) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + d; o.frequency.value = d ? 660 : 523; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.32); }); };
  coup(); sonnerie.t = setInterval(coup, 2200);
}

/* ---- accueil ---- */
function peint() {
  if (!S) return;
  if (S.attente) { page(`<div class="centre">${logo}<h1>Bonjour ${esc(S.nom)}</h1><p>Damien doit accepter cet appareil. Garde cette page ouverte, elle s’ouvrira toute seule.</p><div class="points"><u></u><u></u><u></u></div></div>`); return; }
  const G = S.appel?.gens.filter((g) => g.type === "tel") || [], demandes = (S.gestion || []).flatMap((x) => x.app.filter((y) => !y.ok).map((y) => ({ ...y, vrai: y.qui, m: x.id, qui: x.nom })));
  page(`<header><img src="/icons/logo.webp" alt="Visio Family" width="64" height="64"><h1>Bonjour ${esc(S.nom)}</h1><button class="carre" data-a="reglages" aria-label="Réglages">${ic("regl", 26)}</button></header>
  ${maj.dispo ? `<div class="demande"><p><b>Nouvelle version ${esc(maj.dispo)} disponible</b></p><div><button data-a="majfaire" class="vert">Mettre à jour</button></div></div>` : ""}
  ${carteNotif(false)}
  ${demandes.map((d) => `<div class="demande"><p><b>${esc(d.qui)}</b> veut entrer avec un nouvel appareil : ${esc(d.nom)}${d.vrai && d.vrai !== d.qui ? `. Prénom tapé : ${esc(d.vrai)}` : ""}</p><div><button data-a="accepter" data-id="${d.m}" data-app="${d.id}" class="vert">Accepter</button><button data-a="refuser" data-id="${d.m}" data-app="${d.id}">Refuser</button></div></div>`).join("")}
  <section class="liste"><h2>Ma famille</h2>${S.famille.filter((f) => f.id !== S.moi).map((f, i) => `<div class="qui"><span class="rond c${i % 4}" aria-hidden="true">${esc([...f.nom][0]?.toUpperCase())}</span><div><b>${esc(f.nom)}</b><small>${G.some((g) => g.m === f.id) ? "En appel" : f.la ? "Appli ouverte" : f.joignable ? "Joignable par notification" : "Appli fermée"}</small></div>${G.length ? "" : `<button class="video" data-a="appeler" data-id="${f.id}" aria-label="Appeler ${esc(f.nom)}">${ic("cam", 30)}</button>`}</div>`).join("") || `<p class="vide">${S.chef ? "Ajoute quelqu’un dans Réglages, onglet Famille." : "Personne d’autre pour l’instant."}</p>`}</section>
  <button class="ver" data-a="apropos"><span><b>Version ${VERSION}</b><small>${maj.dispo ? `Version ${esc(maj.dispo)} disponible` : "À jour. Voir les nouveautés"}</small></span><u>Mises à jour</u></button>
  <button class="appeler" data-a="appeler">${ic("cam", 60)}${G.length ? `Rejoindre l’appel<small>${esc(G.map((g) => g.nom).join(", "))}</small>` : "Appeler toute<br>la famille"}</button>`);
  const n = $("#sonne"), so = S.appel?.sonne, sonne = so && !veut && !occupe && so.par !== S.moi && (!so.m || so.m === S.moi) && ignore !== so.q && Date.now() - S.recu + so.age < 60000 && !G.some((g) => g.m === S.moi);
  if (sonne && n.hidden) { n.innerHTML = `${logo}<h1>${esc(S.famille.find((f) => f.id === so.par)?.nom || "La famille")} appelle</h1><button class="vert" data-a="appeler">${ic("cam", 48)}Répondre</button><button data-a="ignorer">Pas maintenant</button>`; n.hidden = false; sonnerie(true); clearTimeout(peint.t); peint.t = setTimeout(() => peint(), 61000 - so.age); }
  if (!sonne && !n.hidden) { n.hidden = true; sonnerie(false); }
  if (!$("#reglages").hidden && !$("#reglages").contains(document.activeElement?.closest?.("input,select"))) peintReglages(); else if ($("#reglages").hidden === false && ["famille", "ecran"].includes(onglet) && !document.activeElement?.value) peintReglages();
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
const ferme = () => { $("#reglages").hidden = $("#fond").hidden = true; };
const ONGLETS = [["son", "Son"], ["camera", "Caméra"], ["ecran", "Écran"], ["famille", "Famille"], ["ambiance", "Ambiance"], ["apropos", "À propos"]];
const inter = (k, t, on, d = "") => `<label class="inter"><span>${t}${d ? `<small>${d}</small>` : ""}</span><input type="checkbox" data-c="${k}" ${on ? "checked" : ""}><i></i></label>`;
const motSuivi = () => { const C = visio.cadreur; return !visio.on ? "Le suivi démarrera pendant l’appel." : C.etat === "charge" ? "Préparation du suivi, environ 10 Mo la première fois…" : C.etat === "erreur" ? "Le suivi ne marche pas sur cet appareil. Choisis Zoom à la main." : C.combien ? `Je suis ${C.combien} personne${C.combien > 1 ? "s" : ""}` : "Je cherche quelqu’un dans l’image…"; };
/* Plan du grand écran : on range les images avec le doigt, le rétro suit aussitôt. */
function placesTv(e) {
  const g = S.appel?.gens || [], T = g.filter((x) => x.type === "tel" && x.m !== S.moi), R = {}; for (const l of (mesureTv?.l || [])) { const x = g.find((y) => y.sid === l.sid); if (x && l.h) R[x.m] = l.l / l.h; }
  const L = T.map((x) => ({ id: x.m, nom: x.nom, r: R[x.m] || 16 / 9 })); if (T.length && e.coin && e.ct === "t" && veut) L.push({ id: S.moi, nom: "Moi", r: forme($("#mur .moi video")) || 16 / 9 }); return range(L, e.ordre, (x) => x.id);
}
function plateau(e) {
  const L = placesTv(e), G = L.find((x) => x.id === e.qui) || L[0], P = plan(L, 160, 90, { e: 1.6, vue: e.vue, grand: G?.id, cote: e.cote }), b = (a, k, v, t, on) => `<button data-a="${a}" data-id="${e.id}" data-k="${v}" class="${on ? "choisi" : ""}">${t}</button>`;
  return `<h3>Mon grand écran</h3>${L.length ? `<div class="plan" data-id="${e.id}">${L.filter((x) => P[x.id]).map((x, i) => { const q = P[x.id]; return `<div data-m="${x.id}" class="c${i % 4}" style="left:${q.x / 1.6}%;top:${q.y / 0.9}%;width:${q.l / 1.6}%;height:${q.h / 0.9}%">${esc(x.nom)}</div>`; }).join("")}${e.coin && e.ct !== "t" ? `<i class="${e.pos}">Moi</i>` : ""}</div><p>${L.length > 1 ? "Glisse une image sur une autre pour les échanger. Touche une image pour la mettre en grand." : "Il faut au moins 2 images pour les ranger."}</p>` : "<p>Pendant un appel, le plan de ton grand écran s’affiche ici.</p>"}
  <div class="deux">${b("vue", "", "egal", "Tous pareils", e.vue === "egal")}${b("vue", "", "petite", "Un grand, petites vignettes", e.vue === "petite")}${b("vue", "", "moyenne", "Un grand, vignettes moyennes", e.vue === "moyenne")}${b("vue", "", "seul", "Un seul", e.vue === "seul")}</div>
  ${["petite", "moyenne"].includes(e.vue) ? `<h3>Place des vignettes</h3><div class="trois">${b("cote", "", "g", "À gauche", e.cote === "g")}${b("cote", "", "b", "En bas", e.cote === "b")}${b("cote", "", "d", "À droite", e.cote === "d")}</div>` : ""}
  ${e.vue === "egal" ? "" : `<h3>Qui est en grand</h3><div class="deux">${b("qui", "", "", "Celui qui parle", !e.qui)}${L.map((x) => b("qui", "", x.id, esc(x.nom), e.qui === x.id)).join("")}</div>`}
  <h3>Ma caméra sur le grand écran</h3><div class="deux">${b("coin", "", "non", "Non", !e.coin)}${b("coin", "", "p", "Petite, dans un coin", e.coin && e.ct === "p")}${b("coin", "", "m", "Moyenne, dans un coin", e.coin && e.ct === "m")}${b("coin", "", "t", "Comme les autres", e.coin && e.ct === "t")}</div>
  ${e.coin && e.ct !== "t" ? `<h3>Quel coin</h3><div class="deux">${[["hg", "Haut gauche"], ["hd", "Haut droite"], ["bg", "Bas gauche"], ["bd", "Bas droite"]].map(([k, t]) => b("pos", "", k, t, e.pos === k)).join("")}</div>` : ""}`;
}
let prise = null;
document.addEventListener("pointerdown", (ev) => { const d = ev.target.closest(".plan [data-m]"); if (!d) return; ev.preventDefault(); prise = { d, x: ev.clientX, y: ev.clientY, b: false }; try { d.setPointerCapture(ev.pointerId); } catch {} });
document.addEventListener("pointermove", (ev) => { if (!prise) return; const dx = ev.clientX - prise.x, dy = ev.clientY - prise.y; if (!prise.b && Math.hypot(dx, dy) < 8) return; prise.b = true; prise.d.classList.add("tenue"); prise.d.style.transform = `translate(${dx}px,${dy}px)`; });
for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, (ev) => {
  if (!prise) return; const { d, b } = prise, pl = d.closest(".plan"), e = S?.ecrans?.find((x) => x.id === pl?.dataset.id); prise = null; d.classList.remove("tenue"); d.style.transform = ""; if (!e || n === "pointercancel") return peintReglages();
  if (!b) { const grand = e.vue !== "egal" && e.qui === d.dataset.m; lien.envoie({ t: "vue", id: e.id, v: grand ? "egal" : e.vue === "egal" ? "petite" : e.vue, qui: grand ? "" : d.dataset.m }); return; }
  const c = [...pl.querySelectorAll("[data-m]")].find((x) => { if (x === d) return false; const r = x.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; }); if (!c) return peintReglages();
  const O = placesTv(e).map((x) => x.id), i = O.indexOf(d.dataset.m), j = O.indexOf(c.dataset.m); [O[i], O[j]] = [O[j], O[i]]; const q = e.vue !== "egal" ? { qui: e.qui === O[j] ? O[i] : e.qui === O[i] ? O[j] : e.qui } : {}; lien.envoie({ t: "vue", id: e.id, ordre: O, ...q });
});
const VUES = {
  son() {
    const L = [...visio.P.values()].filter((p) => p.g.type === "tel"); $("#reglages")._l = L.map((p) => p.g.m).join();
    const E = (S.ecrans || []).filter((e) => e.la), T = tv();
    return (E.length ? `<h3>Le son sort de</h3><div class="deux"><button data-a="sonici" class="${T ? "" : "choisi"}">Ce téléphone</button>${E.map((e) => `<button data-a="sontv" data-id="${e.id}" class="${T?.id === e.id ? "choisi" : ""}">${esc(e.nom)}</button>`).join("")}</div>` + (T ? inter("antiecho", "Éviter l’écho", lis("antiecho", true), "Coupe ton micro pendant que les autres parlent. Chacun parle à son tour. Sans cela, ils s’entendront revenir.") : "") : "")
      + (L.length ? L.map((p) => { const v = Math.round((volumes[p.g.m] ?? 1) * 100); return `<label class="curseur"><span>${esc(p.g.nom)}</span><output>${v} %</output><input type="range" min="0" max="150" step="5" value="${v}" data-v="${p.g.m}"></label>`; }).join("") : `<p>Pendant un appel, chaque personne a son curseur ici.</p>`)
      + inter("agc", "Renforcer ma voix quand je suis loin", visio.agc, "Coupé par défaut : une fois allumé, le téléphone peut faire varier le volume de ta voix chez les autres.");
  },
  camera: () => { const z = visio.cadre === "fixe" ? visio.zoomInfo() : null, C = visio.cadreur, m = C.manuel;
    const cad = `<h3>Cadrage</h3><div class="trois">${[["fixe", "Fixe"], ["auto", "Me suivre"], ["manuel", "Zoom à la main"]].map(([k, t]) => `<button data-a="cadrage" data-k="${k}" class="${visio.cadre === k ? "choisi" : ""}">${t}</button>`).join("")}</div>`
      + (visio.cadre === "auto" ? `<p id="suivi">${esc(motSuivi())}</p><h3>Zoom le plus fort</h3><div class="trois">${[[1.6, "Doux"], [2.4, "Moyen"], [3.2, "Fort"]].map(([k, t]) => `<button data-a="force" data-k="${k}" class="${C.force === k ? "choisi" : ""}">${t}</button>`).join("")}</div>` : "")
      + (visio.cadre === "manuel" ? `<label class="curseur"><span>Zoom</span><output>${m.z.toFixed(1)} ×</output><input type="range" min="1" max="4" step="0.1" value="${m.z}" data-man="z"></label><label class="curseur"><span>Gauche, droite</span><output></output><input type="range" min="0" max="1" step="0.01" value="${m.x}" data-man="x"></label><label class="curseur"><span>Haut, bas</span><output></output><input type="range" min="0" max="1" step="0.01" value="${m.y}" data-man="y"></label>` : "");
    return cad + (z ? `<label class="curseur"><span>Zoom</span><output>${(z.v / z.min).toFixed(1)} ×</output><input type="range" min="${z.min}" max="${z.max}" step="${z.pas}" value="${z.v}" data-z="${z.min}"></label>` : "") + VUES.cotes() + (objs.length > 2 ? `<h3>Objectif</h3>${objs.map((d) => `<button data-a="objectif" data-id="${esc(d.deviceId)}" class="${visio.flux?.getVideoTracks()[0]?.getSettings().deviceId === d.deviceId ? "bleu" : ""}">${esc(d.label)}</button>`).join("")}` : ""); },
  cotes: () => `<h3>Côté</h3><div class="deux"><button data-a="face" data-f="user" class="${visio.face === "user" ? "choisi" : ""}">Avant</button><button data-a="face" data-f="environment" class="${visio.face !== "user" ? "choisi" : ""}">Arrière</button></div><button data-a="repare">Relancer la caméra</button><p>Pour filmer avec un autre appareil : ouvre ton lien dessus et rejoins l’appel. Il prend la place de celui-ci.</p>`,
  ecran: () => `<form id="flier"><label for="code">Code affiché sur l’écran</label><div class="ligne"><input id="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required placeholder="0000"><button class="vert">Relier</button></div></form>${(S.ecrans || []).map((e) => `<div class="qui"><div><b>${esc(e.nom)}</b><small>${e.la ? (e.v ? `Allumé et relié, version ${esc(e.v)}` : "Ancienne version : ferme et rouvre l’appli du rétro") : "Éteint"}</small></div><button data-a="delier" data-id="${e.id}">Retirer</button></div>${e.la ? `<div class="taille"><span><b>Taille de l’image</b><small>Réduis si les bords sont coupés</small></span><button data-a="taille" data-id="${e.id}" data-z="${e.z - 2}" aria-label="Réduire" ${e.z <= 80 ? "disabled" : ""}>−</button><output>${e.z} %</output><button data-a="taille" data-id="${e.id}" data-z="${e.z + 2}" aria-label="Agrandir" ${e.z >= 100 ? "disabled" : ""}>+</button></div>${plateau(e)}<button data-a="majecran" data-id="${e.id}">Mettre à jour l’écran</button>` : ""}`).join("")}<p>Sur le rétroprojecteur, ouvre l’appli Visio Family ou l’adresse <b>${esc(location.host)}/ecran</b>. Pour choisir où sort le son : onglet Son.</p>${S.chef ? inter("vp8", "Autre format d’image", S.codec === "vp8", "À essayer seulement si l’image du rétro saccade ou reste noire. Raccroche puis rappelle.") : ""}`,
  famille: () => { const la = new Set((S.appel?.gens || []).map((g) => g.m)); return (veut ? S.famille.filter((f) => f.id !== S.moi && !la.has(f.id)).map((f) => `<div class="qui"><div><b>${esc(f.nom)}</b><small>${f.la ? "Appli ouverte" : f.joignable ? "Joignable par notification" : "Appli fermée"}</small></div><button class="vert" data-a="rappeler" data-id="${f.id}" data-nom="${esc(f.nom)}">Appeler</button></div>`).join("") : "") + carteNotif(true) + VUES.gens(); },
  gens: () => (S.chef ? `<form id="fcreer"><label for="nouveau">Ajouter une personne</label><div class="ligne"><input id="nouveau" maxlength="24" autocomplete="off" required placeholder="Prénom"><button class="vert">Ajouter</button></div></form><button class="bleu" data-a="majapp">Mettre à jour tous les appareils ouverts</button>` + S.gestion.map((x) => `<article><header><b>${esc(x.nom)}</b>${x.chef ? "<small>Toi</small>" : ""}</header>${x.app.map((y) => `<div class="app"><span>${esc(y.nom)}<small>${!y.ok ? "En attente de ton accord" : y.ver ? `Version ${esc(y.ver)}${neuve(VERSION, y.ver) ? ", ancienne" : ", à jour"}` : "Version inconnue"}${y.ok ? (y.la ? ", ouvert" : ", fermé") : ""}</small></span>${y.ok && y.id !== S.app ? `<button class="${y.ver && !neuve(VERSION, y.ver) ? "" : "bleu"}" data-a="majapp" data-app="${y.id}">Mettre à jour</button>` : ""}${y.ok ? "" : `<button class="vert" data-a="accepter" data-id="${x.id}" data-app="${y.id}">Accepter</button>`}${y.id === S.app ? "<small>Cet appareil</small>" : `<button data-a="refuser" data-id="${x.id}" data-app="${y.id}">${y.ok ? "Retirer" : "Refuser"}</button>`}</div>`).join("") || "<p>Pas encore entré</p>"}${x.chef ? "" : `<div class="actions"><button class="bleu" data-a="envoyer" data-id="${x.id}">Envoyer son lien</button><button data-a="nouveaulien" data-id="${x.id}">Changer le lien</button><button data-a="supprimer" data-id="${x.id}">Supprimer</button></div>`}</article>`).join("") : `<p>Damien gère les personnes et les liens.</p>` + S.famille.map((f) => `<div class="qui"><div><b>${esc(f.nom)}</b></div></div>`).join("")),
  apropos: () => `<div class="version"><img src="/icons/logo.webp" alt="" width="72" height="72"><div><b>Visio Family ${VERSION}</b><small>${maj.dispo ? `Nouvelle version ${esc(maj.dispo)} disponible` : "Mise à jour automatique"}</small></div></div>${maj.dispo ? `<button class="vert" data-a="majfaire">Mettre à jour</button>` : `<button class="bleu" data-a="majcherche">Rechercher une mise à jour</button>`}<h3>Essai</h3>${VUES.essai()}<h3>Nouveautés</h3>${notes(HISTORIQUE)}`,
  ambiance: () => `<p>Chaque famille apparaît à une fenêtre de la maison. Elle s’éclaire quand quelqu’un parle.</p><div class="deux ambs">${AMBIANCES.map(([k, t]) => `<button data-a="amb" data-k="${k}" class="${S.amb === k ? "choisi" : ""}"><span style="background-image:url(/amb/${ambiance(k)}.svg)" class="${k}"></span>${t}</button>`).join("")}</div>${S.chef ? `<button class="bleu" data-a="ambtous">Mettre cette ambiance chez toute la famille</button>` : ""}<h3>Couleur des réglages</h3><div class="deux"><button data-a="theme" data-t="clair" class="${document.body.dataset.theme === "clair" ? "choisi" : ""}">Clair</button><button data-a="theme" data-t="soir" class="${document.body.dataset.theme === "soir" ? "choisi" : ""}">Soir</button></div>`,
  essai: () => `<p>Relais pour les réseaux difficiles : <b>${S.relais ? "installé" : "pas encore installé"}</b></p><pre id="chiffres">${esc(texteBilan())}</pre><button class="bleu" data-a="copier">Copier le bilan</button><p>Après l’essai, copie ce bilan et envoie-le à Claude.</p>`,
};
function peintReglages() {
  if (prise) return;
  const R = $("#reglages"), haut = $(".corps", R)?.scrollTop || 0; if (!S || S.attente) return;
  R.innerHTML = `<header><h2>Réglages</h2><button data-a="ferme">Fermer</button></header><div class="onglets" role="tablist">${ONGLETS.map(([k, t]) => `<button role="tab" aria-selected="${k === onglet}" data-a="onglet" data-o="${k}">${t}</button>`).join("")}</div><div class="corps">${VUES[onglet]()}</div>`; $(".corps", R).scrollTop = haut;
}
function texteBilan() {
  const l = [`Visio Family ${VERSION}, ${appareil()}, ${new Date().toLocaleString("fr-FR")}`, `Écran gardé allumé : ${visio.verrouOk ? "oui" : visio.on ? "non pris en charge" : "à voir en appel"}`];
  if (!bilan.length) l.push("Lance un appel pour voir les mesures."); if (visio.on) l.push(`Cadrage : ${visio.cadre}${visio.cadre === "auto" ? ", " + motSuivi() : ""}`);
  for (const m of bilan) l.push(`${m.type === "ecran" ? (visio.P.get(m.sid)?.g.m === S?.moi ? "Vers mon écran" : "Vers l’écran de l’autre maison") : m.nom} : ${m.etat}, délai ${m.delai ?? "?"} ms, ${m.relais ? "par le relais" : "liaison directe"}`, m.l ? `  reçu ${m.l}x${m.h}, ${m.ips} images/s, ${m.kbps} kb/s, perte ${m.perte} %, ${m.codec}` : "", m.el ? `  envoyé ${m.el}x${m.eh}, ${m.eips} images/s, ${m.ekbps} kb/s, ${m.ecodec}${m.frein && m.frein !== "none" ? ", limité par " + (m.frein === "cpu" ? "le téléphone" : "le réseau") : ""}` : "");
  if (mesureTv && Date.now() - mesureTv.q < 15000) { l.push(`Écran « ${mesureTv.ecran} » (${mesureTv.info})`); for (const m of mesureTv.l) l.push(`  ${m.nom} : ${m.etat}${m.noir ? `, RIEN À L’ÉCRAN (${m.kbps || 0} kb/s reçus, ${m.decodees || 0} images décodées)` : ""}, ${m.l || 0}x${m.h || 0}, ${m.ips ?? 0} images/s, ${m.jetees ?? 0} perdues, décodage ${m.decode ?? "?"} ms, ${m.codec || "?"}, qualité ${m.niveau || 1} sur 4`); }
  return l.filter(Boolean).join("\n");
}
setInterval(async () => { if (veut && visio.on) { bilan = await visio.mesures(); } if ($("#suivi")) $("#suivi").textContent = motSuivi(); if ($("#chiffres")) $("#chiffres").textContent = texteBilan(); if (veut) peintAppel(); }, 2000);

const copie = async (t) => { try { await navigator.clipboard.writeText(t); info("Copié."); } catch { prompt("Copie ce texte :", t); } };
const ACTIONS = {
  recharge: () => location.reload(), appeler: (b) => rejoins(b.dataset.id), rappeler: (b) => { lien.envoie({ t: "rappeler", pour: b.dataset.id }); info(b.dataset.nom ? `Ça sonne chez ${b.dataset.nom}.` : "Ça sonne."); },
  apropos() { onglet = "apropos"; ACTIONS.reglages(); }, vu() { $("#neuf")?.remove(); }, majapp(b) { lien.envoie({ t: "majapp", app: b.dataset.app || "" }); },
  notif: () => notifs(true), notifnon() { lien.envoie({ t: "push" }); navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => s?.unsubscribe()).catch(() => {}); }, essaipush: () => lien.envoie({ t: "essaipush" }), plustard() { garde("plustard", Date.now()); peint(); },
  async objectif(b) { if (await visio.retourne(b.dataset.id)) garde("face", visio.face); else info("Cet objectif ne répond pas."); peintReglages(); }, fin: () => quitte(), ferme, reglages() { $("#reglages").hidden = $("#fond").hidden = false; peintReglages(); }, onglet(b) { onglet = b.dataset.o; peintReglages(); if (onglet === "camera" && visio.on) visio.objectifs().then((l) => { objs = l; if (onglet === "camera") peintReglages(); }); $("#reglages .corps").scrollTop = 0; },
  main() { main = !main; lien.envoie({ t: "main", on: main }); peintAppel(); },
  mic() { visio.mic = !visio.mic; visio.applique(); peintAppel(); }, cam() { visio.cam = !visio.cam; visio.applique(); peintAppel(); },
  async tour() { if (!(await visio.retourne())) info("L’autre caméra ne répond pas."); garde("face", visio.face); }, async face(b) { if (visio.face !== b.dataset.f) { if (visio.on) await ACTIONS.tour(); else { visio.face = b.dataset.f; garde("face", visio.face); } } peintReglages(); }, repare: () => visio.on ? visio.repareCamera(true) : info("À utiliser pendant un appel."),
  ignorer() { ignore = S.appel?.sonne?.q || 0; peint(); }, theme(b) { theme(b.dataset.t); garde("theme", b.dataset.t); peintReglages(); }, copier: () => copie(texteBilan()),
  accepter: (b) => lien.envoie({ t: "accepter", id: b.dataset.id, app: b.dataset.app }), refuser: (b) => lien.envoie({ t: "refuser", id: b.dataset.id, app: b.dataset.app }),
  async majcherche(b) { b.textContent = "Recherche…"; const x = await maj.cherche(); info(x === "neuve" ? "Nouvelle version trouvée." : x === "ajour" ? "Tu as déjà la dernière version." : "Pas de connexion. Réessaie."); peintReglages(); }, majfaire: () => veut ? info("La mise à jour se fera après l’appel.") : location.reload(),
  vue: (b) => lien.envoie({ t: "vue", id: b.dataset.id, v: b.dataset.k }), qui: (b) => lien.envoie({ t: "vue", id: b.dataset.id, qui: b.dataset.k }), cote: (b) => lien.envoie({ t: "vue", id: b.dataset.id, cote: b.dataset.k }), pos: (b) => lien.envoie({ t: "coin", id: b.dataset.id, pos: b.dataset.k }), ranger() { onglet = "ecran"; ACTIONS.reglages(); const p = $("#reglages .plan"); if (p) $("#reglages .corps").scrollTop = p.offsetTop - $("#reglages .corps").offsetTop - 44; },
  async cadrage(b) { await visio.cadrage(b.dataset.k); garde("cadre", visio.cadre); peintReglages(); }, force(b) { visio.cadreur.force = +b.dataset.k; garde("force", +b.dataset.k); peintReglages(); }, coin: (b) => lien.envoie({ t: "coin", id: b.dataset.id, on: b.dataset.k !== "non", ct: b.dataset.k }),
  amb: (b) => lien.envoie({ t: "ambiance", v: b.dataset.k }), ambtous() { lien.envoie({ t: "ambiance", v: S.amb, tous: true }); info("Toute la famille a cette ambiance."); },
  sontv: (b) => lien.envoie({ t: "sonecran", id: b.dataset.id, on: true }), sonici() { const e = tv(); if (e) lien.envoie({ t: "sonecran", id: e.id, on: false }); },
  taille: (b) => lien.envoie({ t: "taille", id: b.dataset.id, z: +b.dataset.z }), majecran(b) { lien.envoie({ t: "majecran", id: b.dataset.id }); info("L’écran se recharge."); },
  delier: (b) => sur(b, () => lien.envoie({ t: "delier", id: b.dataset.id })), nouveaulien: (b) => sur(b, () => lien.envoie({ t: "nouveaulien", id: b.dataset.id }), "L’ancien lien s’arrête. Toucher encore pour confirmer"), supprimer: (b) => sur(b, () => lien.envoie({ t: "supprimer", id: b.dataset.id })),
  async envoyer(b) { const x = S.gestion.find((y) => y.id === b.dataset.id), u = `${location.origin}/f/${x.cle}`, t = `Bonjour ${x.nom}, voici ton lien personnel pour nos appels vidéo. Garde-le, c’est toujours le même, et ne le donne à personne.`; if (navigator.share) try { return await navigator.share({ text: t, url: u }); } catch (e) { if (e.name === "AbortError") return; } copie(t + "\n" + u); },
};
const sur = (b, f, t = "Toucher encore pour confirmer") => { if (b.dataset.sur) return f(); b.dataset.sur = 1; const v = b.textContent; b.textContent = t; b.classList.add("rouge"); setTimeout(() => { if (b.isConnected) { delete b.dataset.sur; b.textContent = v; b.classList.remove("rouge"); } }, 4000); };
document.addEventListener("click", (e) => { contexte(); if (e.target.id === "fond") return ferme(); const b = e.target.closest("[data-a]"); if (b) ACTIONS[b.dataset.a]?.(b); if ($("#mur")?.dataset.touche) { delete $("#mur").dataset.touche; $("#mur").querySelectorAll("video").forEach((v) => v.play().catch(() => {})); } });
document.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target.id;
  if (f === "fprenom") { const n = $("#prenom").value.trim(); if (n) entre(n); }
  if (f === "flier") { lien.envoie({ t: "lier", code: $("#code").value.trim(), nom: "Écran du salon" }); $("#code").value = ""; $("#code").blur(); }
  if (f === "fcreer") { lien.envoie({ t: "creer", nom: $("#nouveau").value.trim() }); $("#nouveau").value = ""; $("#nouveau").blur(); }
});
document.addEventListener("input", (e) => { if (e.target.dataset?.man) { const k = e.target.dataset.man, m = visio.cadreur.manuel; m[k] = +e.target.value; if (k === "z") e.target.parentNode.querySelector("output").textContent = m.z.toFixed(1) + " ×"; return; } if (e.target.dataset?.z) { visio.zoome(+e.target.value); e.target.parentNode.querySelector("output").textContent = (e.target.value / e.target.dataset.z).toFixed(1) + " ×"; return; } const m = e.target.dataset?.v; if (!m) return; volumes[m] = e.target.value / 100; garde("volumes", volumes); e.target.parentNode.querySelector("output").textContent = e.target.value + " %"; contexte(); peintAppel(); const e2 = tv(); if (e2) { clearTimeout(info.v); info.v = setTimeout(() => lien.envoie({ t: "volecran", id: e2.id, m, n: Math.min(1, volumes[m]) }), 200); } });
document.addEventListener("change", async (e) => { const c = e.target.dataset?.c; if (c === "agc") { visio.agc = e.target.checked; garde("agc", visio.agc); if (visio.on) await visio.repareCamera(true); } if (c === "antiecho") { garde("antiecho", e.target.checked); peintAppel(); } if (c === "vp8") lien.envoie({ t: "codec", v: e.target.checked ? "vp8" : "auto" }); });
addEventListener("pagehide", (e) => { if (veut && !e.persisted) lien?.envoie({ t: "quitter" }); });
const maj = new Maj({ libre: () => !veut && !occupe && $("#sonne").hidden && !/INPUT/.test(document.activeElement?.tagName || "") && $("#reglages").hidden, change: () => { peint(); if (onglet === "apropos" && !$("#reglages").hidden) peintReglages(); } });
{ const vue = lis("vue", ""), H = vue ? HISTORIQUE.filter(([v]) => neuve(v, vue)) : []; // après une mise à jour : ce qui a changé depuis la dernière ouverture
  if (H.length) document.body.insertAdjacentHTML("beforeend", `<div id="neuf" role="dialog" aria-label="Nouveautés"><div><h2>Visio Family est à jour</h2><div class="corps">${notes(H)}</div><button class="gros" data-a="vu">D’accord</button></div></div>`); }
garde("vue", VERSION);
entre("");
