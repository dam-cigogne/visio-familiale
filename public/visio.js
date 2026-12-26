/* Image et son passent directement d'un appareil à l'autre. Le serveur ne sert qu'à les mettre en relation.
   - téléphone <-> téléphone : image et son
   - téléphone  -> écran de l'autre maison : image, et le son seulement si cette maison l'a choisi */
import { Cadreur } from "./suivi.js";
export const NIVEAUX = [ // qualité envoyée, de la plus belle à la plus légère
  { h: 720, i: 25, d: 1700e3 }, { h: 540, i: 24, d: 1000e3 }, { h: 432, i: 20, d: 650e3 }, { h: 288, i: 15, d: 300e3 }, // hauteurs multiples de 16 : certains boîtiers Android n'affichent rien avec 360
];
const COIN = { h: 432, i: 20, d: 600e3 }; // ma caméra, dans un coin de mon propre écran
const VIGNETTE = { h: 240, i: 15, d: 160e3 };

export class Visio {
  constructor({ envoie, change, ice, ecran = false }) {
    Object.assign(this, { envoie, change, ice, ecran, P: new Map(), sid: "", on: false, flux: null, mic: true, cam: true, face: "user", agc: false, gens: [], codec: "auto", cadre: "fixe", simples: new Set() }); if (!ecran) this.cadreur = new Cadreur({ change: () => this.change() });
    this.horloge = setInterval(() => this.veilleSur(), 3000);
    if (!ecran) document.addEventListener("visibilitychange", () => { if (!document.hidden && this.on) { this.ecranAllume(); setTimeout(() => this.repareCamera(), 900); } this.pause(); });
  }
  pause() { // un téléphone passé sur une autre appli coupe sa caméra : on le dit aux autres
    if (this.ecran || !this.on || !/iPhone|iPad|Android/.test(navigator.userAgent) && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return;
    const n = document.hidden ? 1 : 0; if (!n && !this.enPause) return; let ok = true; for (const id of this.P.keys()) ok = this.dire(id, { pause: n }) !== false && ok; if (n || ok) this.enPause = n;
  }
  etat(p) { return p.pause ? "Appli en pause" : p.pc.connectionState === "connected" ? "" : p.ok ? "Reconnexion…" : p.lent ? "Liaison impossible" : "Connexion…"; }
  dire(a, d) { return this.envoie({ t: "sig", a, d }); }
  audio() { return { echoCancellation: true, noiseSuppression: true, autoGainControl: this.agc }; }
  video() { return { ...(this.objectif ? { deviceId: { exact: this.objectif } } : { facingMode: this.face }), width: { ideal: this.cadre === "fixe" ? 1280 : 1920 }, height: { ideal: this.cadre === "fixe" ? 720 : 1080 }, frameRate: { ideal: 25, max: 30 } }; }

  async demarre(sid) {
    if (this.on) return; this.on = true; this.sid = sid;
    try {
      if (!this.ecran) {
        try { if (navigator.audioSession) navigator.audioSession.type = "play-and-record"; } catch {}
        const f = await navigator.mediaDevices.getUserMedia({ audio: this.audio(), video: this.video() });
        if (!this.on || this.sid !== sid) { f.getTracks().forEach((t) => t.stop()); return false; }
        this.flux = await this.habille(f); if (!this.on || this.sid !== sid) { f.getTracks().forEach((t) => t.stop()); return false; } this.applique(); this.ecranAllume();
      } else this.flux = new MediaStream();
      const r = await this.ice().catch(() => null); if (!this.on || this.sid !== sid) return false;
      this.adresses = r?.ice || [{ urls: ["stun:stun.cloudflare.com:3478"] }]; this.pret = true;
    } catch (e) { this.arrete(); throw e; }
    this.change(); return true;
  }
  arrete() {
    this.sourd(); this.on = this.pret = false; for (const id of [...this.P.keys()]) this.ferme(id);
    this.flux?.getTracks().forEach((t) => t.stop()); this.brute?.stop(); this.brute = null; this.cadreur?.arrete(); this.flux = null; this.gens = []; this.attendus = [];
    try { this.verrou?.release(); } catch {} this.verrou = null;
    try { if (!this.ecran && navigator.audioSession) navigator.audioSession.type = "auto"; } catch {}
    this.change();
  }
  async ecranAllume() { try { if (!this.verrou || this.verrou.released) this.verrou = await navigator.wakeLock.request("screen"); this.verrouOk = true; } catch { this.verrouOk = false; } }
  applique() { this.flux?.getAudioTracks().forEach((t) => (t.enabled = this.mic && !this.tait)); this.flux?.getVideoTracks().forEach((t) => { t.enabled = this.cam; t.contentHint = "motion"; }); }

  /* ---- caméra ---- */
  async remplace(genre, piste) { for (const p of this.P.values()) for (const e of p.pc.getSenders()) if (p.genre.get(e) === genre && !(genre === "audio" && !this.sonVers(p.g))) { await e.replaceTrack(piste).catch(() => {}); } }
  async habille(f) { // l'image envoyée : la caméra telle quelle, ou recadrée par le suivi
    this.brute = f.getVideoTracks()[0]; if (this.cadre === "fixe" && !this.cadreur.deguise) { this.cadreur.arrete(); return f; }
    this.cadreur.mode = this.cadre; let s = null; try { s = await this.cadreur.demarre(this.brute); } catch {} if (!s) { this.cadreur.arrete(); return f; }
    return new MediaStream([...f.getAudioTracks(), s]);
  }
  async cadrage(mode) { const avant = this.cadre; this.cadre = mode; this.cadreur.mode = mode; await this.libre(); if (this.cadre !== mode) return; if (this.on && avant !== mode && (avant === "fixe" || mode === "fixe")) { this.zoom = 0; await this.repareCamera(true); } this.change(); }
  async costume(k) { // met ou enlève un déguisement sur l'image que j'envoie
    const C = this.cadreur, avant = C.deguise; C.habit(k); await this.libre(); if (C.deguise !== k || !this.on || !this.flux || this.cadre !== "fixe" || !!avant === !!k) return this.change();
    this.occupe = true; try { const f = await this.habille(new MediaStream([...this.flux.getAudioTracks(), this.brute])); this.flux = f; this.applique(); await this.remplace("video", f.getVideoTracks()[0]); for (const p of this.P.values()) { p.regle = ""; this.debit(p); } } finally { this.occupe = false; } this.change();
  }
  zoomInfo() { const t = this.brute, c = t?.getCapabilities?.().zoom; return c && c.max > c.min ? { min: c.min, max: Math.min(c.max, c.min * 6), pas: c.step || 0.1, v: t.getSettings().zoom ?? c.min } : null; }
  async zoome(v) { const t = this.brute; if (!t) return; this.zoom = v; try { await t.applyConstraints({ advanced: [{ zoom: v }] }); } catch {} }
  async objectifs() { try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId && d.label); } catch { return []; } }
  async libre() { for (let i = 0; i < 60 && this.occupe; i++) await new Promise((r) => setTimeout(r, 100)); } // laisse finir le réglage de caméra en cours
  async retourne(objectif) { // l'autre côté, ou un objectif précis
    await this.libre();
    if (!this.flux || this.occupe) return false; this.occupe = true; const avant = this.face, avantO = this.objectif; this.objectif = objectif || ""; this.zoom = 0; if (!objectif) this.face = avant === "user" ? "environment" : "user"; let ok = true;
    try {
      this.brute?.stop(); this.flux.getVideoTracks().forEach((t) => t.stop());
      const n = (await navigator.mediaDevices.getUserMedia({ video: this.video() })).getVideoTracks()[0];
      if (!this.on) { n.stop(); return false; }
      this.flux = await this.habille(new MediaStream([...this.flux.getAudioTracks(), n])); this.applique(); await this.remplace("video", this.flux.getVideoTracks()[0]); for (const p of this.P.values()) this.debit(p);
    if (objectif) this.face = /front|avant|user|facetime/i.test(n.label) ? "user" : "environment"; } catch { this.face = avant; this.objectif = avantO; ok = false; } finally { this.occupe = false; }
    if (!ok) await this.repareCamera(); this.change(); return ok;
  }
  async repareCamera(force) { // après un appel ou une autre appli, l'iPhone coupe la caméra : on la rallume
    if (!this.on || !this.flux || this.ecran || this.occupe || document.hidden) return;
    const S = [...this.flux.getAudioTracks(), this.brute].filter(Boolean), malade = S.length < 2 || S.some((t) => t.readyState !== "live" || t.muted);
    if (!malade) this.depuis = 0; else this.depuis ||= Date.now();
    if (!force && (!malade || (Date.now() - this.depuis < 2500 && S.every((t) => t.readyState === "live")))) return;
    this.occupe = true;
    try {
      const f = await navigator.mediaDevices.getUserMedia({ audio: this.audio(), video: this.video() }); if (!this.on) { f.getTracks().forEach((t) => t.stop()); return; }
      const vieux = this.flux, vb = this.brute; this.flux = await this.habille(f); this.applique(); await this.remplace("audio", this.flux.getAudioTracks()[0]); await this.remplace("video", this.flux.getVideoTracks()[0]);
      vieux.getTracks().forEach((t) => t.stop()); vb?.stop(); this.depuis = 0; if (this.zoom) await this.zoome(this.zoom); for (const p of this.P.values()) this.debit(p); this.change();
    } catch {} finally { this.occupe = false; }
  }

  /* ---- liaisons ---- */
  accorde(gens, codec) { // qui est dans l'appel maintenant ?
    this.codec = codec || "auto"; this.gens = gens; if (!this.on || !this.pret) return;
    const moi = gens.find((g) => g.sid === this.sid); if (!moi) return; // le serveur ne nous a pas encore inscrits
    this.m = moi.m; const L = gens.filter((g) => (g.m === moi.m ? g.type !== moi.type && (g.type === "ecran" ? g : moi).coin : !(this.ecran && g.type === "ecran")));
    for (const g of L) { const p = this.P.get(g.sid); if (p) { p.g = g; p.vu = Date.now(); this.debit(p); this.sonEcran(p); } else this.ouvre(g); }
    this.nettoie(L); for (const x of (this.attendus || []).splice(0)) this.recoit(x);
  }
  sonVers(g) { return g.type !== "ecran" || (!!g.son && g.m !== this.m); } // jamais ma propre voix sur mon écran
  sonEcran(p) { // l'autre maison vient de choisir où sort le son
    if (this.ecran || p.g.type !== "ecran" || p.son === this.sonVers(p.g)) return; p.son = this.sonVers(p.g);
    const e = p.pc.getSenders().find((x) => p.genre.get(x) === "audio"); e?.replaceTrack(p.son ? this.flux?.getAudioTracks()[0] || null : null).catch(() => (p.son = undefined));
  }
  /* Son sur le rétro : le téléphone ne peut pas effacer un son qu'il ne joue pas. On coupe donc son micro pendant que les autres parlent. */
  ecoute(couper) {
    this.couper = couper; if (this.oreille) return; const vu = new Map(); let avant = "";
    let tour = 0;
    this.oreille = setInterval(() => { // écoute aussi qui parle, pour entourer son image
      const q = Date.now();
      for (const p of this.P.values()) if (p.g.type === "tel" && p.g.m !== this.m) { let n = 0; for (const r of p.pc.getReceivers()) if (r.track?.kind === "audio") for (const s of r.getSynchronizationSources?.() || []) n = Math.max(n, s.audioLevel || 0); p.fond = p.fond === undefined ? Math.min(n, 0.02) : p.fond + (n - p.fond) * (n < p.fond ? 0.3 : 0.004); if (n > Math.max(0.03, p.fond * 3)) vu.set(p.id, q); } // le bruit de fond de la pièce ne compte pas comme une voix
      if (++tour % 3 === 0) { const p = [...this.P.values()].find((x) => x.g.type === "tel" && x.ok); if (p) p.pc.getStats().then((R) => R.forEach((x) => { if (x.type === "media-source" && x.kind === "audio" && x.audioLevel > 0.03 && this.mic && !this.tait) vu.set("moi", Date.now()); })).catch(() => {}); } // et moi
      const l = [...vu].filter(([id, t]) => q - t < 700 && (id === "moi" || this.P.has(id))).map(([id]) => id).sort(), bruit = !!this.couper && [...vu].some(([id, x]) => id !== "moi" && this.P.has(id) && q - x < 400 + (this.traine || 0)); // le rétro joue en retard : on attend qu'il ait fini
      if (!bruit) this.coupeA = 0; else if (!this.coupeA && q > (this.ouvreJusque || 0)) this.coupeA = q; if (this.coupeA && q - this.coupeA > 5000) { this.coupeA = 0; this.ouvreJusque = q + 2000; } // jamais plus de 5 secondes d'affilée
      const t = bruit && !!this.coupeA; this.compte = (this.compte || 0) + 1; if (!t) this.ouvert = (this.ouvert || 0) + 1;
      if (t !== !!this.tait) { this.tait = t; this.applique(); } if (l.join() !== avant) { avant = l.join(); this.parle?.(l); }
    }, 80);
  }
  sourd() { clearInterval(this.oreille); this.oreille = 0; this.tait = false; }
  nettoie(L) { for (const [id, p] of [...this.P]) if (!L.some((g) => g.sid === id) && (this.gens.some((g) => g.sid === id) || Date.now() - p.vu > 12000 || p.pc.connectionState === "failed" || L.some((g) => g.m === p.g.m && g.type === p.g.type))) { this.ferme(id); this.change(); } }
  ferme(id) { const p = this.P.get(id); if (!p) return; this.P.delete(id); clearTimeout(p.t); p.pc.onicecandidate = p.pc.onconnectionstatechange = p.pc.ontrack = null; try { p.pc.close(); } catch {} this.fermee?.(id); }
  parti(sid) { this.gens = this.gens.filter((g) => g.sid !== sid); if (this.P.has(sid)) { this.ferme(sid); this.change(); } }
  ouvre(g) {
    this.ferme(g.sid);
    const pc = new RTCPeerConnection({ iceServers: this.adresses, bundlePolicy: "max-bundle" });
    const p = { g, pc, id: g.sid, flux: new MediaStream(), file: [], genre: new Map(), niveau: 0, vu: Date.now(), ne: Date.now(), ok: false, chef: !this.ecran && (g.type === "ecran" || this.sid < g.sid) }; this.P.set(g.sid, p);
    pc.ontrack = (e) => { p.flux.getTracks().filter((t) => t.kind === e.track.kind && t !== e.track).forEach((t) => p.flux.removeTrack(t)); if (!p.flux.getTracks().includes(e.track)) p.flux.addTrack(e.track); e.track.onunmute = () => this.change(); this.change(); };
    pc.onicecandidate = (e) => { if (e.candidate) this.dire(g.sid, { c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { // coupure de réseau : on relance la liaison toute seule
      clearTimeout(p.t); if (this.P.get(g.sid) !== p) return; const e = pc.connectionState;
      if (e === "connected") { p.ok = true; this.debit(p); }
      if (e === "failed" || e === "disconnected") p.t = setTimeout(() => this.relance(p), e === "failed" ? 300 : 3500);
      this.change();
    };
    if (p.chef) {
      for (const t of this.flux.getTracks()) {
        const x = pc.addTransceiver(t, { direction: g.type === "ecran" ? "sendonly" : "sendrecv", streams: [this.part(t)] }); p.genre.set(x.sender, t.kind); if (t.kind === "audio" && g.type === "ecran") { p.son = this.sonVers(g); if (!p.son) x.sender.replaceTrack(null).catch(() => {}); }
        if (t.kind === "video") this.prefere(x, g.type === "ecran", this.simples.has(g.sid));
      }
      this.offre(p);
    }
    this.change(); return p;
  }
  /* Image et son voyagent séparément : sinon, le retard de l'un retient l'autre, jusqu'à plusieurs secondes. */
  part(t) { return ((this.parts ||= {})[t.kind] ||= new MediaStream()); }
  refais(id) { // trop de retard accumulé : on repart d'une liaison neuve
    const p = this.P.get(id); if (!p) return; const g = p.g; this.refaits = (this.refaits || 0) + 1; if (p.chef) { this.dire(id, { ferme: 1 }); this.ouvre(g); } else { this.ferme(id); this.dire(id, { refais: 1 }); } this.change();
  }
  autreFormat(id) { const p = this.P.get(id); if (!p || p.g.type !== "tel") return; this.ferme(id); this.dire(id, { simple: 1 }); this.change(); } // l'écran reçoit l'image sans réussir à l'afficher
  prefere(x, ecran, simple) { // H.264 d'abord vers le rétro : c'est le format que ces boîtiers décodent le mieux
    if (!ecran) return; const ordre = simple || this.codec === "vp8" ? "video/vp8" : "video/h264";
    try { const L = RTCRtpReceiver.getCapabilities("video").codecs; x.setCodecPreferences([...L.filter((c) => c.mimeType.toLowerCase() === ordre), ...L.filter((c) => c.mimeType.toLowerCase() !== ordre)]); } catch {}
  }
  relance(p) { if (this.P.get(p.id) !== p || p.pc.connectionState === "connected") return; p.chef ? this.offre(p, true) : this.dire(p.id, { re: 1 }); clearTimeout(p.t); p.t = setTimeout(() => this.relance(p), 8000); }
  async offre(p, re) { try { await p.pc.setLocalDescription(await p.pc.createOffer(re ? { iceRestart: true } : {})); this.dire(p.id, { sdp: p.pc.localDescription }); } catch {} }
  recoit(m) { this.suite = (this.suite || Promise.resolve()).then(() => this.traite(m)).catch(() => {}); }
  async traite({ de, d }) {
    if (!this.on || !d) return; if (!this.pret) { if ((this.attendus ||= []).length < 80) this.attendus.push({ de, d }); return; } // arrivé avant que cet appareil soit prêt : gardé, pas perdu
    let p = this.P.get(de);
    if (!p) { const g = this.gens.find((x) => x.sid === de); if (!g || !d.sdp) return; p = this.ouvre(g); }
    const pc = p.pc;
    if (d.ferme) { if (!p.chef) this.ferme(de); return; }
    if (d.refais) { if (p.chef) this.ouvre(p.g); return; }
    if ("plein" in d) { p.plein = !!d.plein; this.debit(p); return; }
    if ("pause" in d) { p.pause = !!d.pause; this.change(); return; }
    if (d.simple) { if (p.chef && !this.simples.has(de)) { this.simples.add(de); this.ouvre(p.g); } return; }
    if (d.re) { if (p.chef) await this.offre(p, true); return; }
    if (Number.isInteger(d.niveau)) { p.niveau = Math.max(0, Math.min(NIVEAUX.length - 1, d.niveau)); this.debit(p); return; }
    if (d.sdp) {
      if (d.sdp.type === "offer" && p.chef) return; if (d.sdp.type === "answer" && pc.signalingState !== "have-local-offer") return;
      await pc.setRemoteDescription(d.sdp); for (const c of p.file.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      if (d.sdp.type === "offer") {
        if (!this.ecran && !p.genre.size) for (const t of this.flux.getTracks()) p.genre.set(pc.addTrack(t, this.part(t)), t.kind);
        await pc.setLocalDescription(await pc.createAnswer()); this.dire(de, { sdp: pc.localDescription });
      }
      this.debit(p);
    }
    if (d.c) { if (pc.remoteDescription) await pc.addIceCandidate(d.c).catch(() => {}); else p.file.push(d.c); }
  }
  async debit(p) { // règle la qualité envoyée à cet appareil
    const e = p.pc.getSenders().find((x) => p.genre.get(x) === "video"), t = e?.track; if (!t || p.pc.connectionState !== "connected") return;
    const vignette = p.g.type === "tel" && this.gens.some((g) => g.type === "ecran" && g.m === p.g.m); // sa maison a un écran : le téléphone n'a besoin que d'une petite image
    const maisons = new Set(this.gens.map((g) => g.m)).size, n = p.g.m === this.m ? (p.g.ct === "t" ? { ...COIN, h: 540, d: 1100e3, i: 24 } : COIN) : vignette && !p.plein ? VIGNETTE : NIVEAUX[Math.max(p.niveau, maisons > 2 ? 1 : 0)];
    const s = t.getSettings(), petit = Math.min(s.width || 1280, s.height || 720), ech = Math.max(1, petit / n.h), cle = [n.h, n.i, ech.toFixed(2)].join();
    if (p.regle === cle) return; p.regle = cle;
    try { const q = e.getParameters(); if (!q.encodings?.length) { p.regle = ""; return; } Object.assign(q.encodings[0], { maxBitrate: n.d, maxFramerate: n.i, scaleResolutionDownBy: ech }); await e.setParameters(q); } catch { p.regle = ""; }
  }
  veilleSur() {
    if (!this.on || !this.pret) return; this.repareCamera(); this.pause(); if (!this.ecran && !document.hidden) this.ecranAllume();
    if (this.gens.some((g) => g.sid === this.sid)) this.accorde(this.gens, this.codec);
    for (const p of [...this.P.values()]) if (p.chef && !p.ok && p.pc.signalingState === "have-local-offer" && Date.now() - p.ne > 6000 && (p.essais || 0) < 6) { this.dire(p.id, { ferme: 1 }); const n = this.ouvre(p.g); n.essais = (p.essais || 0) + 1; n.debut = p.debut || p.ne; n.lent = p.lent; } // sans réponse : on repropose
    for (const p of this.P.values()) if (!p.ok && !p.lent && Date.now() - (p.debut || p.ne) > 15000) { p.lent = true; this.change(); }
  }

  /* ---- mesures ---- */
  async mesures() {
    const L = [];
    for (const p of this.P.values()) {
      const o = { sid: p.id, nom: p.g.nom, type: p.g.type, etat: p.pc.connectionState }, R = await p.pc.getStats().catch(() => null); if (!R) continue;
      const A = p.avant || {}, N = {}, T = new Map(); R.forEach((x) => T.set(x.id, x)); const dt = (a, b) => Math.max(0, (a || 0) - (b || 0));
      R.forEach((x) => {
        if (x.type === "inbound-rtp" && x.kind === "video") {
          Object.assign(N, { q: x.timestamp, dec: x.framesDecoded, jet: x.framesDropped, gel: x.freezeCount, oct: x.bytesReceived, tps: x.totalDecodeTime, rec: x.packetsReceived, per: x.packetsLost }); const s = dt(x.timestamp, A.q) / 1000 || 1, img = dt(x.framesDecoded, A.dec);
          Object.assign(o, { l: x.frameWidth || 0, h: x.frameHeight || 0, ips: A.q ? Math.round(img / s) : 0, jetees: dt(x.framesDropped, A.jet), gels: dt(x.freezeCount, A.gel), kbps: A.q ? Math.round((dt(x.bytesReceived, A.oct) * 8) / 1000 / s) : 0, decode: img ? Math.round((dt(x.totalDecodeTime, A.tps) * 1000) / img) : 0, perte: Math.round((100 * dt(x.packetsLost, A.per)) / Math.max(1, dt(x.packetsReceived, A.rec) + dt(x.packetsLost, A.per))), codec: (T.get(x.codecId)?.mimeType || "").split("/")[1] || "", premiere: !A.q });
          N.vd = x.jitterBufferDelay; N.ve = x.jitterBufferEmittedCount; const e = dt(N.ve, A.ve); if (A.ve !== undefined && e) o.retard = Math.round((dt(N.vd, A.vd) * 1000) / e);
        }
        if (x.type === "inbound-rtp" && x.kind === "audio") { N.ao = x.bytesReceived; o.audio = A.ao !== undefined && x.bytesReceived > A.ao; N.en = x.totalAudioEnergy; if (A.en !== undefined) o.voix = x.totalAudioEnergy - A.en > 0.00001; N.ad = x.jitterBufferDelay; N.ae = x.jitterBufferEmittedCount; const e = dt(N.ae, A.ae); if (A.ae !== undefined && e) o.retardSon = Math.round((dt(N.ad, A.ad) * 1000) / e); } // le son arrive-t-il vraiment ?
        if (x.type === "outbound-rtp" && x.kind === "video") { N.oq = x.timestamp; N.oo = x.bytesSent; const s = dt(x.timestamp, A.oq) / 1000 || 1; Object.assign(o, { el: x.frameWidth || 0, eh: x.frameHeight || 0, eips: Math.round(x.framesPerSecond || 0), ekbps: A.oq ? Math.round((dt(x.bytesSent, A.oo) * 8) / 1000 / s) : 0, frein: x.qualityLimitationReason || "", ecodec: (T.get(x.codecId)?.mimeType || "").split("/")[1] || "" }); }
        if (x.type === "candidate-pair" && x.state === "succeeded" && (x.nominated || x.selected) && x.currentRoundTripTime !== undefined) { o.delai = Math.round(x.currentRoundTripTime * 1000); o.relais = T.get(x.localCandidateId)?.candidateType === "relay" || T.get(x.remoteCandidateId)?.candidateType === "relay"; }
      });
      p.avant = N; p.mesure = o; L.push(o);
      p.tard = Math.max(o.retard || 0, o.retardSon || 0) > 900 ? (p.tard || 0) + 1 : 0; if (p.tard >= 3 && Date.now() - (this.refaitA || 0) > 60000) { this.refaitA = Date.now(); this.refais(p.id); }
    }
    return L;
  }
}
