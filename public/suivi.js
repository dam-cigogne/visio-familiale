/* Cadrage automatique : le téléphone ne bouge pas, c'est l'image qui zoome et suit les personnes.
   Tout se passe sur cet appareil : aucune image n'est envoyée pour être analysée. */
import { ACCESSOIRES } from "./fete.js";
export class Cadreur {
  constructor({ change }) { Object.assign(this, { change, mode: "auto", force: 2.4, manuel: { z: 1, x: 0.5, y: 0.5 }, etat: "", gens: [], v: null }); this.dessin = document.createElement("canvas"); this.petit = Object.assign(document.createElement("canvas"), { width: 256, height: 256 }); }
  async demarre(piste) {
    this.arrete(); const v = (this.v = Object.assign(document.createElement("video"), { muted: true, playsInline: true, autoplay: true })); v.setAttribute("playsinline", ""); v.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1"; document.body.append(v);
    v.srcObject = new MediaStream([piste]); v.play().catch(() => {}); for (let i = 0; i < 60 && !v.videoWidth; i++) await new Promise((r) => setTimeout(r, 50));
    if (this.v !== v) return null; this.gens = []; this.c = null; this.taille(); this.g ||= this.dessin.getContext("2d", { alpha: false }); this.image();
    const sortie = this.dessin.captureStream(25).getVideoTracks()[0]; this.sortie = sortie; const boucle = () => { if (this.v !== v) return; this.image(); v.requestVideoFrameCallback ? v.requestVideoFrameCallback(boucle) : requestAnimationFrame(boucle); }; boucle();
    this.secours = setInterval(() => { if (Date.now() - (this.dernier || 0) > 250) { if (v.paused) v.play().catch(() => {}); this.image(); } }, 100); // certains navigateurs endorment une vidéo cachée
    this.regarde(v); return sortie;
  }
  arrete() { clearInterval(this.secours); clearTimeout(this.t); const v = this.v; this.v = null; if (v) { v.srcObject = null; v.remove(); } this.sortie?.stop(); this.sortie = null; this.etat = ""; }
  taille() { const L = this.v?.videoWidth || 1280, H = this.v?.videoHeight || 720, k = Math.min(1, 720 / Math.min(L, H)), l = Math.round((L * k) / 2) * 2, h = Math.round((H * k) / 2) * 2; if (L !== this.L || H !== this.H || this.dessin.width !== l || this.dessin.height !== h) { this.L = L; this.H = H; this.dessin.width = l; this.dessin.height = h; this.c = null; this.gens = []; } }
  image() {
    if (!this.v?.videoWidth) return; this.taille(); const { L, H } = this, q = performance.now(), dt = Math.min(0.1, (q - (this.q || q)) / 1000); this.q = q; this.dernier = Date.now();
    const but = this.but(); this.c ||= { x: L / 2, y: H / 2, h: H, vx: 0, vy: 0, vh: 0 }; const c = this.c, k = this.mode === "auto" ? 4.5 : 40, a = 2 * Math.sqrt(k); // ressort amorti : démarre et s'arrête en douceur
    for (const [p, w] of [["x", "vx"], ["y", "vy"], ["h", "vh"]]) { c[w] += (k * (but[p] - c[p]) - a * c[w]) * dt; c[p] += c[w] * dt; }
    const h = Math.min(H, Math.max(H / 6, c.h)), l = (h * L) / H, x = Math.min(L - l, Math.max(0, c.x - l / 2)), y = Math.min(H - h, Math.max(0, c.y - h / 2)); this.vue = { x, y, l, h };
    try { this.g.drawImage(this.v, x, y, l, h, 0, 0, this.dessin.width, this.dessin.height); if (this.deguise) this.pare(dt, x, y, l); } catch {}
  }
  /* ---- déguisements ---- */
  habit(k) { const avant = this.deguise; this.deguise = Object.hasOwn(ACCESSOIRES, k) ? k : ""; if (!avant || !this.deguise) this.tetes = []; if (!this.deguise) return; const T = (this.tissus ||= {}); if (T[k]) return; const i = new Image(); i.onload = () => { const c = document.createElement("canvas"), e = 480 / i.naturalWidth; c.width = 480; c.height = Math.round(i.naturalHeight * e); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); T[k] = c; }; i.src = `/deg/${k}.svg`; }
  tete(r, X, Y) { // place et taille d'une tête d'après les yeux, le nez et les oreilles
    const p = r.p, vu = (i) => p[i][2] > 0.3; if (r.n < 0.2 || !vu(1) || !vu(2)) return null; const [ax, ay, bx, by] = [X(p[2][0]), Y(p[2][1]), X(p[1][0]), Y(p[1][1])], d = Math.hypot(bx - ax, by - ay), o = vu(3) && vu(4) ? Math.hypot(X(p[3][0]) - X(p[4][0]), Y(p[3][1]) - Y(p[4][1])) : 0, l = Math.max(d * 2.25, o * 1.08);
    const x = (ax + bx) / 2, y = (ay + by) / 2, z = vu(0); return l < 14 ? null : { x, y, nx: z ? X(p[0][0]) : x, ny: z ? Y(p[0][1]) : y + l * 0.27, l, a: d > l * 0.2 ? Math.atan2(by - ay, bx - ax) : 0 };
  }
  coiffe(N) { const t = Date.now(); this.tetes ||= []; for (const n of N) { const g = this.tetes.find((g) => g.maj !== t && Math.hypot(g.n.x - n.x, g.n.y - n.y) < Math.max(g.n.l, n.l)); if (g) { n.l = g.n.l + (n.l - g.n.l) * 0.5; g.n = n; g.maj = t; } else this.tetes.push({ ...n, n, maj: t }); } this.tetes = this.tetes.filter((g) => t - g.maj < Math.max(900, (this.ms || 0) * 4)).slice(0, 6); }
  pare(dt, x, y, l) { // pose l'accessoire sur chaque tête
    const T = this.tissus?.[this.deguise], A = this.deguise && ACCESSOIRES[this.deguise][1]; if (!T || !this.tetes?.length) return; const e = this.dessin.width / l, g = this.g, k = 1 - Math.exp(-dt * 20);
    for (const t of this.tetes) { for (const i of ["x", "y", "nx", "ny", "l", "a"]) t[i] += (t.n[i] - t[i]) * k; const L = t.l * A.l * e, H = (L * T.height) / T.width; g.save(); g.translate(((A.nez ? t.nx : t.x) - x) * e, ((A.nez ? t.ny : t.y) - y) * e); g.rotate(t.a); g.drawImage(T, -L * A.x, t.l * A.d * e - H * A.y, L, H); g.restore(); }
  }
  but() { // où l'image doit aller
    const { L, H } = this; if (this.mode === "fixe") return { x: L / 2, y: H / 2, h: H }; if (this.mode === "manuel") { const m = this.manuel, h = H / m.z, l = L / m.z; return { x: Math.min(L - l / 2, Math.max(l / 2, m.x * L)), y: Math.min(H - h / 2, Math.max(h / 2, m.y * H)), h }; }
    const t = Date.now(), P = this.gens.filter((p) => p.fois >= 2 && t - p.vu < 3000); if (P.length) this.vuA = t;
    if (!P.length) { if (t - (this.vuA || 0) > 5000) this.b = { x: L / 2, y: H / 2, h: H }; return this.b || { x: L / 2, y: H / 2, h: H }; } // plus personne : on élargit au bout de 5 secondes
    const x0 = Math.min(...P.map((p) => p.x0)), x1 = Math.max(...P.map((p) => p.x1)), y0 = Math.min(...P.map((p) => p.y0)), y1 = Math.max(...P.map((p) => p.y1));
    const h = Math.min(H, Math.max((y1 - y0) * 1.4, ((x1 - x0) * 1.45 * H) / L, H / this.force)), l = (h * L) / H, n = { x: Math.min(L - l / 2, Math.max(l / 2, (x0 + x1) / 2)), y: Math.min(H - h / 2, Math.max(h / 2, y0 - h * 0.14 + h / 2)), h }, b = this.b;
    if (!b || !b.h) return (this.b = n); // petite zone calme : l'image ne bouge pas pour un simple geste
    const loin = Math.abs(n.x - b.x) > l * 0.09 || Math.abs(n.y - b.y) > h * 0.11 || n.h / b.h > 1.16 || n.h / b.h < 0.8; if (loin) this.suit = t; if (t - (this.suit || 0) < 900) this.b = n; return this.b;
  }
  demande(image, delai) { // question posée à l'ouvrier, avec un temps limite
    this.ouvrier ||= new Worker("/ia/ouvrier.js", { type: "module" }); const O = this.ouvrier, n = (this.num = (this.num || 0) + 1);
    return new Promise((ok, non) => { const fin = (f, x) => { clearTimeout(t); O.removeEventListener("message", recu); O.removeEventListener("error", rate); f(x); }, recu = ({ data }) => { if (data.n === n) data.e ? fin(non, new Error(data.e)) : fin(ok, data.r); }, rate = (e) => fin(non, new Error(e.message || "ouvrier")), t = setTimeout(() => fin(non, new Error("trop long")), delai); O.addEventListener("message", recu); O.addEventListener("error", rate); O.postMessage({ n, image }); });
  }
  renvoie() { this.ouvrier?.terminate(); this.ouvrier = this.pret = this.ia = null; }
  async regarde(v) { // cherche les personnes, 3 à 5 fois par seconde
    try {
      if (!this.ia) { this.etat = "charge"; this.change(); await (this.pret ||= this.demande(null, 60000)); this.ia = true; }
      if (this.v !== v) return; this.etat = "actif"; this.change();
    } catch (e) { this.renvoie(); this.pourquoi = String(e?.message || e); if (this.v === v) { this.etat = "erreur"; this.change(); } return; }
    let n = 0; const p = this.petit.getContext("2d", { willReadFrequently: true });
    const tour = async () => {
      if (this.v !== v) return; let pause = 400; const q = performance.now();
      if ((this.mode === "auto" || this.deguise) && v.videoWidth && !document.hidden) try {
        const { L, H } = this, c = Math.min(L, H), Z = [{ x: 0, y: 0, l: L, h: H }]; for (const f of [0, 0.5, 1]) Z.push({ x: (L - c) * f, y: (H - c) * f, l: c, h: c }); // toute l'image, puis par morceaux pour voir les personnes éloignées
        const P = this.gens.filter((g) => Date.now() - g.vu < 3000), b = P.length && n % 3 ? P[n % P.length] : null; let z;
        const S = this.deguise && n % 5 ? (this.mode === "auto" ? P : (this.tetes || []).map(({ n: t }) => ({ x0: t.x - t.l * 1.9, x1: t.x + t.l * 1.9, y0: t.y - t.l * 1.5, y1: t.y + t.l * 2.3 }))) : [];
        if (S.length) { const x0 = Math.min(...S.map((s) => s.x0)), x1 = Math.max(...S.map((s) => s.x1)), y0 = Math.min(...S.map((s) => s.y0)), y1 = Math.max(...S.map((s) => s.y1)), s = Math.min(Math.max(L, H), Math.max(x1 - x0, y1 - y0) * 1.1); z = { x: (x0 + x1 - s) / 2, y: (y0 + y1 - s) / 2, l: s, h: s }; }
        else if (b) { const s = Math.min(Math.max(L, H), Math.max(b.x1 - b.x0, b.y1 - b.y0) * 2.2), x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; z = { x: x - s / 2, y: y - s / 2, l: s, h: s }; } else z = Z[(this.k = ((this.k || 0) + 1) % 4)];
        n++; const e = 256 / Math.max(z.l, z.h), dx = (256 - z.l * e) / 2, dy = (256 - z.h * e) / 2; p.fillRect(0, 0, 256, 256); p.drawImage(v, 0, 0, L, H, dx - z.x * e, dy - z.y * e, L * e, H * e);
        const R = await this.demande(p.getImageData(0, 0, 256, 256), 8000); if (this.v !== v) return; const X = (x) => (x * 256 - dx) / e + z.x, Y = (y) => (y * 256 - dy) / e + z.y; if (this.mode === "auto") this.range(R.map((r) => this.personne(r, X, Y)).filter(Boolean)); if (this.deguise) this.coiffe(R.map((r) => this.tete(r, X, Y)).filter(Boolean));
        const ms = performance.now() - q; this.ms = Math.round((this.ms || ms) * 0.9 + ms * 0.1); pause = this.deguise ? Math.max(30, ms * 0.5) : Math.max(150, ms * 1.2);
      } catch (e) { pause = 1500; if (++this.rate > 6) { this.renvoie(); this.pourquoi = String(e?.message || e); this.etat = "erreur"; this.change(); return; } }
      this.t = setTimeout(tour, pause);
    };
    this.rate = 0; tour();
  }
  personne(r, X, Y) { // de la tête aux hanches : c'est ce qu'on veut voir en visio
    if (r.n < 0.2) return null; const t = r.p.slice(0, 5).filter((p) => p[2] > 0.25), e = [r.p[5], r.p[6]].filter((p) => p[2] > 0.25), h = [r.p[11], r.p[12]].filter((p) => p[2] > 0.25); if (!t.length && e.length < 2) return null;
    let x0 = X(r.x0), x1 = X(r.x1), y0 = Y(r.y0), y1 = Y(r.y1); const w = x1 - x0, hh = y1 - y0; if (w < 12 || hh < 12) return null; if (h.length && Y(h[0][1]) > y0 + hh * 0.3) y1 = Math.min(y1, Math.max(...h.map((p) => Y(p[1]))));
    const ep = e.length === 2 ? Math.abs(X(e[0][0]) - X(e[1][0])) : w * 0.5; y0 = (t.length ? Math.min(...t.map((p) => Y(p[1]))) : y0) - ep * 0.35; return { x0, x1, y0: Math.max(0, y0), y1: Math.min(this.H, y1), n: r.n };
  }
  range(N) { // relie les personnes trouvées à celles déjà suivies
    const t = Date.now(); for (const n of N) { const cx = (n.x0 + n.x1) / 2, cy = (n.y0 + n.y1) / 2, g = this.gens.filter((g) => g.maj !== t && Math.abs((g.x0 + g.x1) / 2 - cx) < Math.max(g.x1 - g.x0, n.x1 - n.x0) * 0.9 && Math.abs((g.y0 + g.y1) / 2 - cy) < Math.max(g.y1 - g.y0, n.y1 - n.y0) * 0.9).sort((a, b) => Math.abs((a.x0 + a.x1) / 2 - cx) - Math.abs((b.x0 + b.x1) / 2 - cx))[0];
      if (g) { for (const k of ["x0", "x1", "y0", "y1"]) g[k] += (n[k] - g[k]) * 0.6; g.fois++; g.vu = g.maj = t; } else this.gens.push({ ...n, fois: 1, vu: t, maj: t }); }
    this.gens = this.gens.filter((g) => t - g.vu < (g.fois < 2 ? 1500 : 3000));
  }
  get combien() { return this.gens.filter((p) => p.fois >= 2).length; }
}
