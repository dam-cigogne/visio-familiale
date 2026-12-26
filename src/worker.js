import { DurableObject } from "cloudflare:workers";
import { VERSION } from "../public/version.js";
import { AMBIANCES } from "../public/ambiance.js";
import { cles, pousse, valide } from "./push.js";

// Empreinte du lien maître (celui de Damien). Le lien lui-même n'est jamais dans le code.
// En cas de perte : mettre ici l'empreinte SHA-256 d'une nouvelle clé, l'ancienne est alors refusée.
const EMPREINTE_MAITRE = "464a7caf8ea9abc6aacdcf78a9d7c36659a56c86127beb0ba81dfc57eb5455a9";
const APK = "https://github.com/dam-cigogne/visio-familiale/releases/download/apk/visio-familiale.apk";
const MAX_MAISONS = 4, MAX_APPAREILS = 8;
const CLE = /^[A-Za-z0-9_-]{32}$/;

const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
const hasard = (n = 24) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
const court = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, "0")).join("");
const empreinte = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const propre = (s, n) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);

const ENTETES = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self'; media-src 'self' blob: mediastream:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow",
  "permissions-policy": "camera=(self), microphone=(self), screen-wake-lock=(self), geolocation=()",
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    const famille = () => env.FAMILLE.get(env.FAMILLE.idFromName("famille"), { locationHint: "weur" });
    if (p === "/ws" || p.startsWith("/api/")) {
      if (req.headers.get("origin") !== url.origin) return json({ erreur: "refusé" }, 403);
      return famille().fetch(req);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json({ erreur: "refusé" }, 405);
    if (p === "/apk") return Response.redirect(APK, 302);
    const m = p.match(/^\/f\/([^/]+)(\/app\.webmanifest)?$/);
    if (m && !CLE.test(m[1])) return Response.redirect(url.origin + "/", 302);
    if (m?.[2]) return new Response(JSON.stringify({
      name: "Visio Family", short_name: "Visio Family", lang: "fr", id: "/f/" + m[1], start_url: "/f/" + m[1], scope: "/", display: "standalone",
      background_color: "#FFFFFF", theme_color: "#FFFFFF",
      icons: [...[192, 512].map((t) => ({ src: `/icons/icone-${t}.png`, sizes: `${t}x${t}`, type: "image/png", purpose: "any" })), { src: "/icons/masque-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    }), { headers: { "content-type": "application/manifest+json", ...ENTETES, "cache-control": "no-store" } });
    const fichier = m ? "/index.html" : p === "/" ? "/prive.html" : p === "/ecran" ? "/ecran.html" : p;
    const r = await env.ASSETS.fetch(new Request(url.origin + fichier, { headers: req.headers }));
    const rep = m ? new Response((await r.text()).replace("__MANIFESTE__", `/f/${m[1]}/app.webmanifest`), { status: r.status, headers: { "content-type": "text/html; charset=utf-8" } }) : new Response(r.body, r);
    for (const [k, v] of Object.entries(ENTETES)) rep.headers.set(k, v);
    if (fichier.endsWith(".html")) rep.headers.set("cache-control", "no-store");
    return rep;
  },
};

/* Toute la famille tient dans un seul objet : personnes, appareils acceptés, écrans et appel en cours.
   Aucune image ni aucun son ne passe ici : seulement les messages qui mettent les appareils en relation. */
export class Famille extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { this.d = (await ctx.storage.get("d")) || { membres: {}, ecrans: {}, appel: null, codec: "auto" }; this.vapid = await ctx.storage.get("vapid"); if (!this.vapid) await ctx.storage.put("vapid", (this.vapid = await cles())); });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  garde() { return this.ctx.storage.put("d", this.d); }
  lit(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
  tous() { return this.ctx.getWebSockets().filter((w) => w.readyState === 1).map((ws) => ({ ws, a: this.lit(ws) })); }
  dit(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  ferme(ws, code, r) { try { ws.serializeAttachment({}); ws.close(code, r); } catch {} }

  async membre(cle) { // qui se cache derrière ce lien ?
    if (!CLE.test(cle || "")) return null;
    const h = await empreinte(cle);
    if (h === EMPREINTE_MAITRE) {
      let id = Object.keys(this.d.membres).find((i) => this.d.membres[i].chef);
      if (!id) { id = court(); this.d.membres[id] = { nom: "", chef: true, app: {} }; }
      if (this.d.membres[id].h !== h) { this.d.membres[id].h = h; this.d.membres[id].app = {}; await this.garde(); } // nouvelle clé maître : on repart de zéro pour les appareils
      return id;
    }
    return Object.keys(this.d.membres).find((i) => !this.d.membres[i].chef && this.d.membres[i].cle === cle) || null;
  }
  async appareil(req, mid) { // le cookie de cet appareil, pour cette personne
    const c = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)v_${mid}=([A-Za-z0-9_-]{32})`))?.[1];
    if (!c) return null;
    const h = await empreinte(c), app = this.d.membres[mid].app, id = Object.keys(app).find((i) => app[i].h === h);
    return id ? { id, secret: c } : null;
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/ws") return this.branche(req, url);
    if (req.method !== "POST") return json({ erreur: "refusé" }, 405);
    let b; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return json({ erreur: "refusé" }, 400); }
    if (url.pathname === "/api/code") { // code à 6 chiffres tapé sur la page d'accueil : il donne le lien, une seule fois. L'accord de Damien reste obligatoire ensuite.
      const now = Date.now(), R = this.d.rates?.q > now - 600e3 ? this.d.rates : (this.d.rates = { q: now, n: 0 }); if (R.n >= 10) return json({ erreur: "trop" }, 429);
      const c = String(b.code || ""), x = /^\d{6}$/.test(c) && this.d.codes && Object.hasOwn(this.d.codes, c) ? this.d.codes[c] : null, M = x && x.f > now ? this.d.membres[x.m] : null;
      if (!M?.cle) { R.n++; await this.garde(); return json({ erreur: "code" }, 403); } delete this.d.codes[c]; await this.garde(); return json({ cle: M.cle });
    }
    if (url.pathname === "/api/entrer") {
      const mid = await this.membre(b.cle);
      if (!mid) return json({ erreur: "lien" }, 403);
      const M = this.d.membres[mid]; let ap = await this.appareil(req, mid);
      if (!ap && !b.nom) return json({ nouveau: true, nom: M.nom });
      const nom = propre(b.nom, 24); if (nom && M.chef && !M.nom) M.nom = nom;
      if (!ap) {
        const attente = Object.keys(M.app).filter((i) => !M.app[i].ok).sort((x, y) => M.app[x].vu - M.app[y].vu);
        while (attente.length >= 3) delete M.app[attente.shift()];
        if (Object.keys(M.app).length >= MAX_APPAREILS) return json({ erreur: "trop" }, 403);
        ap = { id: court(), secret: hasard() };
        // Seul le tout premier appareil du lien maître entre sans accord ; tous les autres attendent celui de Damien.
        M.app[ap.id] = { h: await empreinte(ap.secret), nom: propre(b.appareil, 30) || "Appareil", qui: nom, ok: !!M.chef && !Object.values(M.app).some((x) => x.ok), vu: Date.now() };
      } else M.app[ap.id].vu = Date.now();
      await this.garde(); this.diffuse();
      const sec = url.protocol === "https:" ? " Secure;" : "";
      return json({ ok: M.app[ap.id].ok }, 200, { "set-cookie": `v_${mid}=${ap.secret}; Path=/; Max-Age=34560000; HttpOnly;${sec} SameSite=Lax` });
    }
    if (url.pathname === "/api/ice") { // adresses de mise en relation, avec le relais si la clé est installée
      let ok = false;
      if (b.ecran) ok = !!(await this.ecran(b.ecran, b.secret));
      else { const mid = await this.membre(b.cle), ap = mid && (await this.appareil(req, mid)); ok = !!ap && this.d.membres[mid].app[ap.id].ok; }
      if (!ok) return json({ erreur: "refusé" }, 403);
      const { TURN_KEY_ID: id, TURN_KEY_API_TOKEN: jeton } = this.env;
      if (id && jeton) try {
        const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, { method: "POST", headers: { authorization: `Bearer ${jeton}`, "content-type": "application/json" }, body: JSON.stringify({ ttl: 43200 }) });
        if (r.ok) { const d = await r.json(); if (Array.isArray(d.iceServers)) return json({ ice: d.iceServers.map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) })), relais: true }); }
      } catch {}
      return json({ ice: [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }], relais: false });
    }
    return json({ erreur: "refusé" }, 404);
  }
  async ecran(id, secret) { const e = Object.hasOwn(this.d.ecrans, String(id)) && this.d.ecrans[id]; return e && CLE.test(secret || "") && e.h === (await empreinte(secret)) ? e : null; }

  async branche(req, url) {
    if (req.headers.get("upgrade") !== "websocket") return json({ erreur: "refusé" }, 426);
    const [client, ws] = Object.values(new WebSocketPair());
    const refuse = (r) => { ws.accept(); ws.send(JSON.stringify({ t: "refus", r })); ws.close(4003, r); return new Response(null, { status: 101, webSocket: client }); };
    let a;
    if (url.searchParams.get("role") === "ecran") {
      if (this.tous().filter((x) => x.a.r === "x").length >= 20) return refuse("trop");
      a = { r: "x" }; // écran pas encore reconnu : il se présente par son premier message
    } else {
      const mid = await this.membre(url.searchParams.get("cle")); if (!mid) return refuse("lien");
      const ap = await this.appareil(req, mid); if (!ap) return refuse("appareil");
      a = { r: "m", m: mid, a: ap.id }; const v = url.searchParams.get("v") || "", y = this.d.membres[mid].app[ap.id];
      if (y.ver !== v && /^[\d.]{3,12}$/.test(v)) y.ver = v; y.vu = Date.now(); await this.garde();
    }
    this.ctx.acceptWebSocket(ws); ws.serializeAttachment(a);
    if (a.r === "m") this.diffuse();
    return new Response(null, { status: 101, webSocket: client });
  }

  /* ---- qui est là ---- */
  accepte(a) { return a.r === "m" && !!this.d.membres[a.m]?.app[a.a]?.ok; }
  dansAppel(T = this.tous()) { // un appareil par maison, plus son écran
    const l = [];
    for (const { ws, a } of T) if (a.s && this.accepte(a)) l.push({ ws, sid: a.s, m: a.m, nom: this.d.membres[a.m].nom || "Sans nom", c: Object.keys(this.d.membres).indexOf(a.m) % 5, type: "tel", main: !!a.main });
    for (const { ws, a } of T) if (a.r === "e" && a.s && this.d.ecrans[a.e]) { const m = this.d.ecrans[a.e].m; if (l.some((x) => x.type === "tel" && x.m === m)) l.push({ ws, sid: a.s, m, nom: this.d.ecrans[a.e].nom, type: "ecran", son: !!this.d.ecrans[a.e].son, coin: this.d.ecrans[a.e].coin !== false, ct: this.d.ecrans[a.e].ct || "p" }); }
    return l;
  }
  diffuse(sauf) {
    const T = this.tous().filter((x) => x.ws !== sauf), D = this.d, C = this.dansAppel(T);
    if (D.appel && !C.some((x) => x.type === "tel")) { D.appel = null; this.garde(); }
    const gens = C.map(({ sid, m, nom, c, type, son, coin, ct, main }) => ({ sid, m, nom, c, type, ...(main ? { main } : {}), ...(type === "ecran" ? { son, coin, ct } : {}) })), appel = D.appel ? { depuis: D.appel.depuis, par: D.appel.par, gens, sonne: D.appel.sonne ? { ...D.appel.sonne, age: Date.now() - D.appel.sonne.q } : null } : null;
    const la = new Set(T.filter((x) => this.accepte(x.a)).map((x) => x.a.m)), ecransLa = new Map(T.filter((x) => x.a.r === "e").map((x) => [x.a.e, x.a.ver || ""]));
    const appsLa = new Set(T.filter((x) => x.a.r === "m").map((x) => x.a.a));
    const famille = Object.entries(D.membres).map(([id, M], i) => ({ id, nom: M.nom || "Sans nom", c: i % 5, la: la.has(id), joignable: Object.values(M.app).some((x) => x.ok && x.push) }));
    for (const { ws, a } of T) {
      if (a.r === "x") continue;
      if (a.r === "e") { const e = D.ecrans[a.e]; if (e) this.dit(ws, { t: "etat", v: VERSION, ecran: true, z: e.z || 100, son: !!e.son, coul: e.coul || "vif", vol: e.vol || {}, ct: e.ct || "p", pos: e.pos || "bd", cote: e.cote || "d", ordre: e.ordre || [], vue: e.vue || "egal", qui: e.qui || "", nom: e.nom, m: e.m, maison: D.membres[e.m]?.nom || "", appel, codec: D.codec, amb: D.membres[e.m]?.amb || "saison" }); continue; }
      const M = D.membres[a.m]; if (!M) continue;
      if (!this.accepte(a)) { this.dit(ws, { t: "etat", v: VERSION, attente: true, nom: M.nom }); continue; }
      const ecrans = Object.entries(D.ecrans).filter(([, e]) => e.m === a.m).map(([id, e]) => ({ id, nom: e.nom, la: ecransLa.has(id), v: ecransLa.get(id) || "", z: e.z || 100, coul: e.coul || "vif", son: !!e.son, coin: e.coin !== false, ct: e.ct || "p", pos: e.pos || "bd", cote: e.cote || "d", ordre: e.ordre || [], vue: e.vue || "egal", qui: e.qui || "" }));
      this.dit(ws, { t: "etat", v: VERSION, moi: a.m, app: a.a, nom: M.nom, amb: M.amb || "saison", chef: !!M.chef, vapid: this.vapid.pub, push: !!M.app[a.a].push, famille: famille.map((f) => (T.some((x) => x.a.m === f.id && x.a.auto?.includes(a.m) && this.accepte(x.a)) ? { ...f, auto: true } : f)), ecrans, appel, codec: D.codec, relais: !!(this.env.TURN_KEY_ID && this.env.TURN_KEY_API_TOKEN),
        gestion: M.chef ? Object.entries(D.membres).map(([id, x]) => ({ id, nom: x.nom || "Sans nom", chef: !!x.chef, cle: x.cle, app: Object.entries(x.app).map(([i, y]) => ({ id: i, nom: y.nom, qui: y.qui, ok: y.ok, vu: y.vu, ver: y.ver || "", la: appsLa.has(i) })) })) : undefined });
    }
  }
  sonne(par, pour) { // sonnerie dans l'appli ouverte + notification, répétée 3 fois tant que personne n'a répondu
    const m = Object.hasOwn(this.d.membres, String(pour)) && pour !== par ? pour : null, s = (this.d.appel.sonne = { q: Date.now(), par, m }), nom = this.d.membres[par].nom || "La famille";
    const tour = async (n) => {
      if (!this.d.appel || this.d.appel.sonne?.q !== s.q) return; const la = new Set(this.dansAppel().map((x) => x.m));
      await Promise.all(Object.entries(this.d.membres).filter(([id]) => id !== par && (!m || id === m) && !la.has(id)).flatMap(([id, M]) => Object.keys(M.app).map((i) => this.envoiePush(id, i, { titre: `${nom} appelle`, texte: "Touche pour répondre", tag: "appel" }).catch(() => 0))));
      if (n < 3) setTimeout(() => this.ctx.waitUntil(tour(n + 1)), 10000);
    };
    this.ctx.waitUntil(tour(1));
  }
  async envoiePush(m, i, o) {
    const y = this.d.membres[m]?.app[i]; if (!y?.ok || !y.push) return 0;
    const s = await pousse(this.vapid, y.push, o, "https://visio-familiale.dam-cigogne.workers.dev"); if (s === 404 || s === 410) { delete y.push; await this.garde(); } return s;
  }
  chasse(f, r) { for (const { ws, a } of this.tous()) if (f(a)) { this.dit(ws, { t: "refus", r }); this.ferme(ws, 4003, r); } }

  async webSocketMessage(ws, brut) {
    if (typeof brut !== "string" || brut.length > 30000) return this.ferme(ws, 1009, "taille");
    let q; try { q = JSON.parse(brut); } catch { return; }
    if (!q || typeof q !== "object") return;
    const a = this.lit(ws), D = this.d;
    if (a.r === "x") return this.presente(ws, a, q);
    if (a.r !== "e" && !this.accepte(a)) return;
    if (q.t === "sig") { // message de mise en relation, seulement entre deux participants de l'appel
      if (!a.s) return; const C = this.dansAppel(); if (!C.some((x) => x.ws === ws)) return;
      const c = C.find((x) => x.sid === q.a); if (c) this.dit(c.ws, { t: "sig", de: a.s, d: q.d }); return;
    }
    if (a.r === "e") { // l'écran envoie ses mesures de fluidité aux téléphones de sa maison
      if (q.t === "mesure") for (const x of this.tous()) if (this.accepte(x.a) && x.a.m === D.ecrans[a.e]?.m) this.dit(x.ws, { t: "mesure", ecran: D.ecrans[a.e].nom, l: Array.isArray(q.l) ? q.l.slice(0, 4) : [], info: propre(q.info, 200) });
      return;
    }
    const chef = !!D.membres[a.m].chef, M = Object.hasOwn(D.membres, String(q.id)) ? D.membres[q.id] : null;
    if (q.t === "parle") { // qui parle : le téléphone le dit à l'écran de sa maison
      if (a.s) for (const x of this.tous()) if (x.a.r === "e" && D.ecrans[x.a.e]?.m === a.m) this.dit(x.ws, { t: "parle", l: (Array.isArray(q.l) ? q.l : []).slice(0, 6).map((s) => propre(s, 12)) }); return;
    }
    if (q.t === "reaction" || q.t === "photo" || q.t === "deguise") { // s'amuser : seulement entre les participants de l'appel
      const now = Date.now(), R = (this.rythme ||= new Map()), c = a.a + q.t; if (!a.s || now - (R.get(c) || 0) < (q.t === "photo" ? 5000 : 250)) return; R.set(c, now); if (R.size > 200) R.clear();
      const C = this.dansAppel(), k = propre(q.k, 12), nom = D.membres[a.m].nom || "Sans nom"; if (!C.some((x) => x.ws === ws)) return;
      if (q.t === "deguise") { const x = C.find((y) => y.sid === q.pour && y.type === "tel"); if (x) this.dit(x.ws, { t: "deguise", k, par: nom, moi: x.ws === ws }); }
      else for (const x of C) this.dit(x.ws, { t: q.t, k, nom, moi: x.ws === ws }); return;
    }
    if (q.t === "auto") { // cet appareil répond tout seul à ces personnes ; oublié dès qu'il se ferme
      const l = (Array.isArray(q.l) ? q.l : []).filter((x) => Object.hasOwn(D.membres, String(x)) && x !== a.m).slice(0, 12); ws.serializeAttachment({ ...a, auto: l.length ? l : undefined }); return this.diffuse();
    }
    if (q.t === "main") { if (!a.s) return; ws.serializeAttachment({ ...a, main: !!q.on }); return this.diffuse(); }
    if (q.t === "rejoindre") {
      if (!/^[a-z0-9]{12}$/.test(q.sid || "")) return;
      const T = this.tous(); if (T.some((x) => x.ws !== ws && x.a.s === q.sid && x.a.a !== a.a)) return;
      const C = this.dansAppel(T), maisons = new Set(C.filter((x) => x.type === "tel" && x.m !== a.m).map((x) => x.m));
      if (maisons.size >= MAX_MAISONS) return this.dit(ws, { t: "info", m: "L’appel est complet : 4 maisons au maximum pour l’instant." , fin: true });
      for (const x of T) if (x.ws !== ws && x.a.m === a.m && x.a.s) { x.ws.serializeAttachment({ ...x.a, s: "" }); if (x.a.a !== a.a) this.dit(x.ws, { t: "info", m: "L’appel continue sur ton autre appareil.", fin: true }); } // un seul appareil filme par maison
      ws.serializeAttachment({ ...a, s: q.sid, main: !!q.main });
      if (!D.appel) { D.appel = { depuis: Date.now(), par: a.m }; this.sonne(a.m, q.pour); await this.garde(); await this.ctx.storage.setAlarm(Date.now() + 30e3); }
    } else if (q.t === "rappeler") { // refaire sonner ceux qui ne sont pas dans l'appel
      if (!D.appel || !a.s) return; if (D.appel.sonne && Date.now() - D.appel.sonne.q < 6000) return this.dit(ws, { t: "info", m: "Ça sonne déjà." });
      this.sonne(a.m, q.pour); await this.garde();
    } else if (q.t === "push") { const y = D.membres[a.m].app[a.a]; if (q.sub) { const s = valide(q.sub); if (!s) return this.dit(ws, { t: "info", m: "Ce navigateur ne permet pas les notifications." }); y.push = s; } else delete y.push; await this.garde(); }
    else if (q.t === "essaipush") {
      const y = D.membres[a.m].app[a.a]; if (!y.push || Date.now() - (y.essai || 0) < 5000) return; y.essai = Date.now();
      const s = await this.envoiePush(a.m, a.a, { titre: "Visio Family", texte: "Les notifications marchent sur cet appareil.", tag: "essai" }); return this.dit(ws, { t: "info", m: s >= 200 && s < 300 ? "Envoyée : elle arrive dans quelques secondes." : `Échec de l’envoi (${s}). Coupe puis réactive les notifications.` });
    } else if (q.t === "quitter") { for (const x of this.dansAppel()) if (x.ws !== ws && a.s) this.dit(x.ws, { t: "parti", sid: a.s }); ws.serializeAttachment({ ...a, s: "", main: false }); } // départ voulu : on retire son image tout de suite
    else if (q.t === "lier") {
      const now = Date.now(); this.rates ||= {}; const L = (this.rates[a.a] ||= []); while (L.length && now - L[0] > 600e3) L.shift();
      if (L.length >= 10) return this.dit(ws, { t: "info", m: "Trop d’essais. Attends 10 minutes." });
      const x = this.tous().find((y) => y.a.r === "x" && y.a.c && y.a.c === String(q.code) && y.a.f > now);
      if (!x) { L.push(now); return this.dit(ws, { t: "info", m: "Code inconnu. Vérifie les 4 chiffres affichés sur l’écran." }); }
      if (Object.keys(D.ecrans).length >= 12) return this.dit(ws, { t: "info", m: "Trop d’écrans reliés. Retires-en un." });
      const id = court(), secret = hasard(); D.ecrans[id] = { nom: propre(q.nom, 24) || "Écran", m: a.m, h: await empreinte(secret) };
      x.ws.serializeAttachment({ r: "e", e: id, s: x.a.sid, ver: x.a.ver }); this.dit(x.ws, { t: "lie", id, secret }); await this.garde(); this.dit(ws, { t: "info", m: "Écran relié." });
    } else if (q.t === "ambiance") { // pour ma maison (téléphones et écran), ou pour toute la famille si c'est Damien
      if (!AMBIANCES.some((x) => x[0] === q.v)) return; if (q.tous && chef) for (const x of Object.values(D.membres)) x.amb = q.v; else D.membres[a.m].amb = q.v; await this.garde();
    } else if (q.t === "delier") {
      const e = Object.hasOwn(D.ecrans, String(q.id)) && D.ecrans[q.id]; if (!e || (e.m !== a.m && !chef)) return;
      delete D.ecrans[q.id]; await this.garde(); this.chasse((x) => x.r === "e" && x.e === q.id, "delie");
    } else if (["taille", "majecran", "bip", "sonecran", "volecran", "coin", "vue"].includes(q.t)) { // réglages d'un écran de sa propre maison
      const e = Object.hasOwn(D.ecrans, String(q.id)) && D.ecrans[q.id]; if (!e || e.m !== a.m) return;
      if (q.t === "bip") { for (const x of this.tous()) if (x.a.r === "e" && x.a.e === q.id) this.dit(x.ws, { t: "bip" }); return; }
      if (q.t === "majecran") { for (const x of this.tous()) if (x.a.r === "e" && x.a.e === q.id) this.dit(x.ws, { t: "recharge" }); return; }
      if (q.t === "sonecran") { for (const i in D.ecrans) if (D.ecrans[i].m === a.m) D.ecrans[i].son = i === q.id && !!q.on; } // un seul endroit joue le son dans une maison
      else if (q.t === "coin") { if (q.on !== undefined) { e.coin = !!q.on; e.ct = ["m", "t"].includes(q.ct) ? q.ct : "p"; } if (["bd", "bg", "hd", "hg"].includes(q.pos)) e.pos = q.pos; }
      else if (q.t === "vue") { if (["egal", "petite", "moyenne", "seul"].includes(q.v)) e.vue = q.v; if (["nat", "vif", "fort"].includes(q.coul)) e.coul = q.coul; if (["d", "g", "b"].includes(q.cote)) e.cote = q.cote; if (Array.isArray(q.ordre)) e.ordre = q.ordre.filter((x) => Object.hasOwn(D.membres, String(x))).slice(0, 12); if (q.qui !== undefined) e.qui = Object.hasOwn(D.membres, String(q.qui)) ? q.qui : ""; }
      else if (q.t === "volecran") { if (!Object.hasOwn(D.membres, String(q.m))) return; (e.vol ||= {})[q.m] = Math.max(0, Math.min(1, +q.n || 0)); }
      else e.z = Math.max(80, Math.min(100, Math.round(+q.z / 2) * 2 || 100)); await this.garde();
    } else if (!chef) return;
    else if (q.t === "code") { // code valable 10 minutes, pour un appareil où l'on ne peut pas envoyer le lien
      if (!M?.cle || M.chef) return; const now = Date.now(), C = (D.codes ||= {}); for (const k in C) if (C[k].f < now || C[k].m === q.id) delete C[k];
      let c; do c = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)); while (C[c]); C[c] = { m: q.id, f: now + 600e3 }; await this.garde(); return this.dit(ws, { t: "code", id: q.id, c });
    }
    else if (q.t === "majapp") { // mettre à jour les appareils des autres ; pendant un appel, ils attendent la fin
      let n = 0; for (const x of this.tous()) if (x.ws !== ws && (x.a.r === "m" ? !q.app || x.a.a === q.app : x.a.r === "e" && !q.app)) { this.dit(x.ws, { t: "recharge" }); n++; }
      if (q.app) for (const x of this.tous()) if (x.a.a === q.app && x.a.r === "m") { const v = (D.membres[x.a.m]?.app[q.app]?.ver || "0").split(".").map(Number); // les versions d'avant la 0.2.1 ne savent pas se mettre à jour à distance
        if (v[0] === 0 && (v[1] < 2 || (v[1] === 2 && v[2] < 1) || v.length < 3)) return this.dit(ws, { t: "info", m: "Version trop ancienne pour le faire à distance. Sur cet appareil : raccroche, ferme l’appli, puis rouvre-la." });
        if (x.a.s) return this.dit(ws, { t: "info", m: "Cet appareil est en appel : il se mettra à jour dès qu’il aura raccroché." }); }
      return this.dit(ws, { t: "info", m: n ? "Mise à jour demandée." : "Cet appareil est fermé : il se mettra à jour à sa prochaine ouverture." });
    }
    else if (q.t === "codec") { D.codec = ["auto", "vp8"].includes(q.v) ? q.v : "auto"; await this.garde(); }
    else if (q.t === "creer") {
      const nom = propre(q.nom, 24); if (!nom || Object.keys(D.membres).length >= 30) return;
      D.membres[court()] = { nom, cle: hasard(), app: {} }; await this.garde();
    } else if (q.t === "nommer" && M) { const nom = propre(q.nom, 24); if (nom) { M.nom = nom; await this.garde(); } }
    else if (q.t === "nouveaulien" && M && !M.chef) { M.cle = hasard(); M.app = {}; await this.garde(); this.chasse((x) => x.r === "m" && x.m === q.id, "lien"); }
    else if (q.t === "supprimer" && M && !M.chef) {
      delete D.membres[q.id]; for (const i in D.ecrans) if (D.ecrans[i].m === q.id) delete D.ecrans[i];
      await this.garde(); this.chasse((x) => (x.r === "m" && x.m === q.id) || (x.r === "e" && !D.ecrans[x.e]), "lien");
    } else if (q.t === "accepter" && M && Object.hasOwn(M.app, String(q.app))) { const y = M.app[q.app]; if (y.qui && !M.chef && !Object.values(M.app).some((x) => x.ok)) M.nom = y.qui; y.ok = true; await this.garde(); }
    else if (q.t === "refuser" && M && Object.hasOwn(M.app, String(q.app)) && q.app !== a.a) { delete M.app[q.app]; await this.garde(); this.chasse((x) => x.r === "m" && x.a === q.app, "appareil"); }
    else return;
    this.diffuse();
  }

  async presente(ws, a, q) { // un écran arrive : déjà relié, ou à relier avec un code
    if (q.t !== "ecran" || !/^[a-z0-9]{12}$/.test(q.sid || "")) return;
    const ver = /^[\d.]{3,12}$/.test(q.v || "") ? q.v : "";
    if (q.id) {
      if (await this.ecran(q.id, q.secret)) {
        for (const x of this.tous()) if (x.ws !== ws && x.a.r === "e" && x.a.e === q.id) this.ferme(x.ws, 4000, "remplace");
        ws.serializeAttachment({ r: "e", e: q.id, s: q.sid, ver }); return this.diffuse();
      }
      return this.dit(ws, { t: "refus", r: "delie" });
    }
    const pris = new Set(this.tous().map((x) => x.a.c)); let c; do c = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)); while (pris.has(c));
    ws.serializeAttachment({ r: "x", sid: q.sid, ver, c, f: Date.now() + 600e3 }); this.dit(ws, { t: "code", c, duree: 600 });
  }

  webSocketClose(ws) { try { ws.serializeAttachment({}); ws.close(1000); } catch {} this.diffuse(ws); }
  webSocketError(ws) { this.diffuse(ws); }
  async alarm() { // pendant un appel : on retire les appareils disparus sans prévenir (batterie, tunnel…)
    if (!this.d.appel) return;
    for (const { ws, a } of this.tous()) { if (!a.s) continue; const vu = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || a.v; if (!vu) ws.serializeAttachment({ ...a, v: Date.now() }); else if (Date.now() - vu > 50e3) this.ferme(ws, 4001, "muet"); }
    this.diffuse(); if (this.d.appel) await this.ctx.storage.setAlarm(Date.now() + 30e3);
  }
}
