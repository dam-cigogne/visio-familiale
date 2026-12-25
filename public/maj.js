/* Mises à jour : l'appli cherche une nouvelle version à l'ouverture, au retour dessus et toutes les 3 minutes.
   Elle se met à jour toute seule, mais jamais pendant un appel. */
import { VERSION } from "./version.js";
export const neuve = (a, b) => { const x = String(a).split("."), y = String(b).split("."); for (let i = 0; i < 3; i++) if ((+x[i] || 0) !== (+y[i] || 0)) return (+x[i] || 0) > (+y[i] || 0); return false; };
export class Maj {
  constructor({ libre, change }) {
    Object.assign(this, { libre, change, dispo: "" }); setInterval(() => this.cherche(), 180000); setInterval(() => this.essaie(), 4000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.cherche(); }); setTimeout(() => this.cherche(), 3000);
  }
  async cherche() { // rend "neuve", "ajour" ou "erreur"
    try { const r = await fetch("/version.js", { cache: "no-store" }), v = (await r.text()).match(/VERSION = "([\d.]+)"/)?.[1]; if (!v) throw 0; this.annonce(v); return neuve(v, VERSION) ? "neuve" : "ajour"; } catch { return "erreur"; }
  }
  annonce(v) { if (!v || !neuve(v, VERSION) || v === this.dispo) return; this.dispo = v; this.change(); this.essaie(); }
  force() { this.demande = true; this.essaie(); } // demandée depuis le téléphone de Damien
  essaie() { // tentatives espacées, pour ne jamais tourner en boucle si le site n'est pas encore à jour partout
    if (this.demande && this.libre()) { this.demande = false; return location.reload(); }
    if (!this.dispo || document.hidden || !this.libre()) return; let t = {}; try { t = JSON.parse(sessionStorage.getItem("visio-maj") || "{}"); } catch { return; }
    if (t.v !== this.dispo) t = { v: this.dispo, n: 0, q: 0 }; if (t.n >= 4 || Date.now() - t.q < 45000) return;
    try { sessionStorage.setItem("visio-maj", JSON.stringify({ ...t, n: t.n + 1, q: Date.now() })); } catch { return; } location.reload();
  }
}
