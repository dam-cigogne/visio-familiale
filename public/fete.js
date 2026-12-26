/* S'amuser : réactions qui volent, compte à rebours de la photo, et liste des déguisements. */
import { $, esc } from "./commun.js";
const D = (s) => `<svg aria-hidden="true" viewBox="0 0 64 64">${s}</svg>`;
export const REACTIONS = {
  coeur: ["Cœur", D('<path fill="#E3202B" d="M32 56C10 40 5 28 8 18c4-12 19-12 24 0 5-12 20-12 24 0 3 10-2 22-24 38z"/><path d="M15 21c2-5 6-6 9-5" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>')],
  rire: ["Rire", D('<circle cx="32" cy="32" r="26" fill="#FFC226"/><path d="M15 34h34c0 24-34 24-34 0z" fill="#5A2410"/><path d="M22 48c5-7 15-7 20 0-5 5-15 5-20 0z" fill="#E3202B"/><path d="M14 26l9-4M50 26l-9-4" stroke="#5A2410" stroke-width="4" stroke-linecap="round"/>')],
  pouce: ["Bravo", D('<path fill="#FFC226" stroke="#B87400" stroke-width="3" stroke-linejoin="round" d="M22 30l9-20c6-2 9 3 8 8l-2 9h14c5 0 7 5 5 9 3 3 2 7-1 9 1 4-1 7-4 8 0 4-3 6-7 6H30c-4 0-6-2-8-3z"/><rect x="8" y="28" width="14" height="30" rx="4" fill="#0060DF"/>')],
  etoile: ["Étoile", D('<path fill="#FFC226" stroke="#B87400" stroke-width="3" stroke-linejoin="round" d="M32 5l8 18 19 2-14 13 4 19-17-10-17 10 4-19L5 25l19-2z"/>')],
  bisou: ["Bisou", D('<path fill="#D8202C" d="M4 30c9-6 14-16 21-16 3 0 5 2 7 4 2-2 4-4 7-4 7 0 12 10 21 16-8 13-17 21-28 21S12 43 4 30z"/><path d="M10 31c9 0 13-3 22-1 9-2 13 1 22 1-9 5-13 6-22 5-9 1-13 0-22-5z" fill="#7C0D15"/><path d="M18 22c3-3 6-3 8-2" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>')],
  confettis: ["Confettis", D('<path d="M8 56l12-32 20 20z" fill="#FFC226" stroke="#B87400" stroke-width="3" stroke-linejoin="round"/><g fill="#E3202B"><circle cx="44" cy="12" r="4"/><rect x="50" y="34" width="8" height="8" rx="2"/></g><g fill="#0060DF"><circle cx="54" cy="22" r="4"/><rect x="26" y="8" width="8" height="8" rx="2"/></g><path d="M34 28q2-8 10-6M40 38q8-6 14-2" stroke="#0A8F55" stroke-width="4" fill="none" stroke-linecap="round"/>')],
};
export const ACCESSOIRES = { // l : largeur, x y : point d'appui dans le dessin, d : écart sous les yeux ; tout en « largeur de tête ». nez : posé d'après le nez, pour suivre un visage tourné
  bonnet: ["Bonnet de Noël", { l: 1.72, x: 0.455, y: 0.88, d: -0.4 }], barbe: ["Barbe", { l: 1.15, x: 0.5, y: 0.2, d: 0.1, nez: 1 }], couronne: ["Couronne", { l: 1.12, x: 0.5, y: 0.93, d: -0.42 }], lunettes: ["Lunettes", { l: 1.06, x: 0.5, y: 0.4, d: 0.02 }],
  moustache: ["Moustache", { l: 0.76, x: 0.5, y: 0.45, d: 0.17, nez: 1 }], lapin: ["Lapin", { l: 1.02, x: 0.5, y: 0.94, d: -0.42 }], fete: ["Chapeau pointu", { l: 0.78, x: 0.5, y: 0.94, d: -0.46 }], chapeau: ["Haut-de-forme", { l: 1.5, x: 0.5, y: 0.87, d: -0.42 }],
};
const calme = matchMedia("(prefers-reduced-motion:reduce)");
const zone = () => $("#vol") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "vol" }));
export function vole(k, nom) {
  const R = Object.hasOwn(REACTIONS, k) && REACTIONS[k]; if (!R) return; const Z = zone(); if (Z.childElementCount > 90) return; const tv = document.body.classList.contains("tv"), r = Math.random;
  if (nom) { const e = document.createElement("b"); e.textContent = nom; Z.append(e); setTimeout(() => e.remove(), 2600); Z.querySelectorAll("b").forEach((x) => x !== e && x.remove()); }
  const pluie = k === "confettis", n = calme.matches ? 1 : pluie ? (tv ? 34 : 46) : tv ? 9 : 12;
  for (let i = 0; i < n; i++) {
    const e = document.createElement("i"), t = pluie ? 2.4 + r() * 1.6 : 2.2 + r() * 1.4, q = r() * (pluie ? 0.7 : 0.9); e.style.cssText = `left:${4 + r() * 92}%;animation:${pluie ? "tombe" : "monte"} ${t}s ${q}s both ${pluie ? "linear" : "ease-out"};--dx:${Math.round(r() * 24 - 12)}vw;--rot:${Math.round(r() * 1000 - 500)}deg;--e:${(0.7 + r() * 0.7).toFixed(2)}`;
    if (pluie) { e.className = "conf"; e.style.background = ["#E3202B", "#FFC226", "#0060DF", "#0A8F55", "#FF7A1A", "#fff"][i % 6]; } else e.innerHTML = R[1]; Z.append(e); setTimeout(() => e.remove(), (t + q) * 1000 + 100);
  }
}
export function compte(nom, fin) { // 3, 2, 1, photo
  $("#compte")?.remove(); const E = Object.assign(document.createElement("div"), { id: "compte" }); E.setAttribute("role", "status"); document.body.append(E); let n = 4;
  const tour = () => { n--; if (n > 0) { E.innerHTML = `<p>${esc(nom)} prend une photo de famille</p><b>${n}</b>`; return setTimeout(tour, 1000); } E.className = "eclair"; E.innerHTML = ""; fin?.(); setTimeout(() => E.remove(), 500); }; tour();
}
