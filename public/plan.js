/* Où placer chaque image, sans marge vide ni image coupée : chaque cadre prend la forme de sa vidéo.
   I = [{ id, r }] (r = largeur / hauteur), dans l'ordre voulu. Rend { id: { x, y, l, h } } dans un écran L x H. */
const borne = (r) => Math.min(2.2, Math.max(0.45, r || 16 / 9));
function rangees(I, L, H, e) { // essaie tous les découpages en rangées et garde celui qui remplit le mieux
  let mieux = null; const n = I.length;
  for (let m = 0; m < 1 << (n - 1); m++) {
    const R = [[I[0]]]; for (let i = 1; i < n; i++) (m >> (i - 1)) & 1 ? R.push([I[i]]) : R[R.length - 1].push(I[i]);
    const h = R.map((r) => (L - e * (r.length - 1)) / r.reduce((s, x) => s + x.r, 0)), libre = H - e * (R.length - 1);
    let bas = 0, haut = Math.max(...h); for (let k = 0; k < 30; k++) { const c = (bas + haut) / 2; h.reduce((s, x) => s + Math.min(x, c), 0) <= libre ? (bas = c) : (haut = c); } // même hauteur partout quand c'est possible
    const hh = h.map((x) => Math.min(x, bas)), A = R.flatMap((r, i) => r.map((x) => hh[i] * hh[i] * x.r)), note = A.reduce((s, x) => s + x, 0) + n * Math.min(...A); // grande surface, sans oublier le plus petit
    if (!mieux || note > mieux.note * 1.001) mieux = { note, R, hh };
  }
  const P = {}; let y = (H - mieux.hh.reduce((s, x) => s + x, 0) - e * (mieux.R.length - 1)) / 2;
  mieux.R.forEach((r, i) => { const h = mieux.hh[i]; let x = (L - r.reduce((s, q) => s + q.r * h, 0) - e * (r.length - 1)) / 2; for (const q of r) { P[q.id] = { x, y, l: q.r * h, h }; x += q.r * h + e; } y += h + e; });
  return P;
}
export function plan(I, L, H, { e = 8, vue = "egal", grand = "", cote = "d" } = {}) {
  I = I.map((x) => ({ id: x.id, r: borne(x.r) })); if (!I.length) return {}; const G = I.find((x) => x.id === grand) || I[0], V = I.filter((x) => x !== G);
  if (vue === "seul") return rangees([G], L, H, e); if (vue === "egal" || !V.length) return rangees(I, L, H, e);
  const part = vue === "moyenne" ? 0.3 : 0.18, P = {}, bas = cote === "b";
  if (bas) { // vignettes en bande sous la grande image
    let h = H * part; const s = V.reduce((a, x) => a + x.r, 0); h = Math.min(h, (L - e * (V.length - 1)) / s); const gh = Math.min(H - h - e, L / G.r), hy = (H - gh - h - e) / 2; P[G.id] = { x: (L - gh * G.r) / 2, y: hy, l: gh * G.r, h: gh };
    let x = (L - s * h - e * (V.length - 1)) / 2; for (const v of V) { P[v.id] = { x, y: hy + gh + e, l: v.r * h, h }; x += v.r * h + e; } return P;
  }
  let l = L * part; const s = V.reduce((a, x) => a + 1 / x.r, 0); l = Math.min(l, (H - e * (V.length - 1)) / s); // vignettes en colonne
  const gl = Math.min(L - l - e, H * G.r), gh = gl / G.r, x0 = (L - gl - l - e) / 2, hv = s * l + e * (V.length - 1);
  P[G.id] = { x: cote === "g" ? x0 + l + e : x0, y: (H - gh) / 2, l: gl, h: gh }; let y = (H - hv) / 2; for (const v of V) { P[v.id] = { x: cote === "g" ? x0 : x0 + gl + e, y, l, h: l / v.r }; y += l / v.r + e; }
  return P;
}
export const range = (L, ordre, cle) => [...L].sort((a, b) => { const i = (ordre || []).indexOf(cle(a)), j = (ordre || []).indexOf(cle(b)); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
