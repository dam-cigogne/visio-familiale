/* Sonneries : jouées note par note par l'appareil, sans aucun fichier. « Vive le vent » est un air de 1857, libre de droits. */
const N = (s, pas, d = pas * 0.95) => s.trim().split(/\s+/).flatMap((x, i) => (x === "." ? [] : x.split("+").map((m) => [+m, i * pas, d])));
const vent = [[76, 0, 1], [76, 1, 1], [76, 2, 2], [76, 4, 1], [76, 5, 1], [76, 6, 2], [76, 8, 1], [79, 9, 1], [72, 10, 1.5], [74, 11.5, 0.5], [76, 12, 3]].map(([m, t, d]) => [m, t * 0.21, d * 0.2]);
export const SONNERIES = {
  carillon: ["Carillon", { son: "cloche", dure: 3.4, l: N("76 72 74 67 . 67 74 76 72", 0.3, 1.1) }],
  marimba: ["Marimba", { son: "bois", dure: 2.9, l: N("72 . 76 79 . 84 79 76 . 74 . 77 81 . 77 74", 0.13, 0.3) }],
  noel: ["Vive le vent", { son: "cloche", dure: 4, l: vent }],
  ancien: ["Téléphone ancien", { son: "grelot", dure: 3.6, l: [...Array(20)].map((_, i) => [i % 2 ? 88 : 84, i * 0.05 + (i > 9 ? 0.35 : 0), 0.06]) }],
  douce: ["Douce", { son: "nappe", dure: 4.6, l: [[60, 0, 1.8], [67, 0.35, 1.8], [72, 0.7, 1.8], [76, 1.05, 2], [57, 2.2, 1.8], [64, 2.5, 1.8], [69, 2.8, 1.8], [72, 3.1, 1.4]] }],
  joyeuse: ["Joyeuse", { son: "bois", dure: 3, l: N("67 72 76 79 76 79 . 84 . 79 76 72 74 . 72", 0.15, 0.32) }],
  aucune: ["Vibreur seul", { l: [], dure: 2.2 }],
};
export const TONALITES = {
  classique: ["Tut… tut…", { son: "pur", dure: 5, l: [[69, 0, 1.5]] }],
  attente: ["Musique douce", { son: "nappe", dure: 6.4, l: [[60, 0, 1.5], [64, 0.4, 1.5], [67, 0.8, 1.5], [72, 1.2, 1.7], [65, 1.6 * 2, 1.5], [69, 3.6, 1.5], [72, 4, 1.5], [67, 4.4, 1.9]] }],
  carillon: ["Carillon", { son: "cloche", dure: 5, l: N("72 76 79", 0.35, 1.2) }],
  aucune: ["Aucune", { l: [], dure: 3 }],
};
const FORMES = { cloche: [["sine", 1, 1], ["sine", 2.76, 0.28], ["sine", 5.4, 0.1]], bois: [["sine", 1, 1], ["sine", 4, 0.22]], grelot: [["square", 1, 0.35], ["sine", 2.4, 0.4]], nappe: [["triangle", 1, 0.8], ["sine", 2, 0.2]], pur: [["sine", 1, 0.8]] };
export function joue(C, [, S], vol = 1, boucle = true) { // rend une fonction qui arrête tout de suite
  const G = C.createGain(); G.gain.value = 0.32 * vol; G.connect(C.destination); let fini = false, t;
  const tour = () => { if (fini || C.state !== "running") return; const q = C.currentTime + 0.05;
    for (const [m, a, d] of S.l) for (const [type, k, v] of FORMES[S.son]) { const o = C.createOscillator(), g = C.createGain(), f = 440 * 2 ** ((m - 69) / 12) * k, b = q + a, lent = S.son === "nappe" || S.son === "pur"; o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, b); g.gain.exponentialRampToValueAtTime(v, b + (lent ? 0.12 : 0.008)); if (S.son === "pur") g.gain.setValueAtTime(v, b + d - 0.1); g.gain.exponentialRampToValueAtTime(0.0001, b + d); o.connect(g).connect(G); o.start(b); o.stop(b + d + 0.05); } };
  tour(); if (boucle) t = setInterval(tour, S.dure * 1000); else t = setTimeout(() => G.disconnect(), S.dure * 1000 + 1500);
  return () => { if (fini) return; fini = true; clearInterval(t); try { G.gain.setTargetAtTime(0, C.currentTime, 0.03); setTimeout(() => G.disconnect(), 300); } catch {} };
}
