export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const MAIN = `<svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 12V6.200a1.400 1.400 0 012.800 0V11M9.800 10.500V4.400a1.400 1.400 0 012.800 0v6M12.600 10.500V5.400a1.400 1.400 0 012.800 0V12M15.400 11V8a1.400 1.400 0 012.800 0v6.500c0 4-2.600 6.500-6 6.500-3 0-4.500-1.300-6-4l-2.300-4c-.9-1.700 1.200-2.900 2.300-1.500L7 12.800"/></svg>`;
export const lis = (k, d) => { try { return JSON.parse(localStorage.getItem("visio-" + k)) ?? d; } catch { return d; } };
export const garde = (k, v) => { try { localStorage.setItem("visio-" + k, JSON.stringify(v)); } catch {} };
export const sid = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
export const poste = async (u, o) => { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o) }); return { s: r.status, ...(await r.json().catch(() => ({}))) }; };

/* Liaison avec le serveur : se rétablit toute seule après une coupure. */
export class Lien {
  constructor(adresse, { ouvert, recu, etat }) { Object.assign(this, { adresse, ouvert, recu, etat, essais: 0, stop: false }); this.ouvre();
    this.pouls = setInterval(() => { if (this.ws?.readyState !== 1) return; if (this.ping && Date.now() - this.ping > 15000) return this.refait(); this.ping ||= Date.now(); try { this.ws.send("ping"); } catch {} }, 8000);
    addEventListener("online", () => this.refait());
    document.addEventListener("visibilitychange", () => { if (!document.hidden && this.ws?.readyState !== 1) this.refait(); });
  }
  ouvre() {
    if (this.stop) return; clearTimeout(this.t); this.ping = 0;
    const ws = (this.ws = new WebSocket(location.origin.replace(/^http/, "ws") + this.adresse()));
    this.t = setTimeout(() => { if (ws.readyState !== 1) this.refait(); }, 10000);
    ws.onopen = () => { if (ws !== this.ws) return; clearTimeout(this.t); this.essais = 0; this.etat(true); this.ouvert(); };
    ws.onmessage = (e) => { if (ws !== this.ws) return; this.ping = 0; if (e.data === "pong") return; let m; try { m = JSON.parse(e.data); } catch { return; } this.recu(m); };
    ws.onclose = () => { if (ws !== this.ws || this.stop) return; this.etat(false); clearTimeout(this.t); this.t = setTimeout(() => this.ouvre(), Math.min(15000, 500 * 2 ** this.essais++)); };
  }
  refait() { if (this.stop) return; const w = this.ws; this.ws = null; try { w?.close(); } catch {} this.etat(false); this.ouvre(); }
  envoie(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  arrete() { this.stop = true; clearTimeout(this.t); clearInterval(this.pouls); try { this.ws?.close(); } catch {} }
}
