/* Notifications Web Push : message chiffré pour l'appareil (RFC 8291) et signature du serveur (RFC 8292). */
const enc = (s) => new TextEncoder().encode(s);
export const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
export const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const colle = (...L) => { const r = new Uint8Array(L.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of L) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (sel, ikm, inf, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel, info: inf }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
const SERVICES = [/^web\.push\.apple\.com$/, /(^|\.)push\.apple\.com$/, /^fcm\.googleapis\.com$/, /(^|\.)google\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
export function valide(s) { // seulement les vrais services de notification des navigateurs
  try { const u = new URL(s.endpoint); if (u.protocol !== "https:" || u.port || s.endpoint.length > 900 || !SERVICES.some((r) => r.test(u.hostname))) return null; if (deb64(s.p256dh).length !== 65 || deb64(s.auth).length !== 16) return null; return { endpoint: u.href, p256dh: s.p256dh, auth: s.auth }; } catch { return null; }
}
export async function cles() { const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]); return { pub: b64(await crypto.subtle.exportKey("raw", k.publicKey)), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) }; }
export async function chiffre(sub, texte) {
  const ua = deb64(sub.p256dh), sel = crypto.getRandomValues(new Uint8Array(16)), moi = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), pub = new Uint8Array(await crypto.subtle.exportKey("raw", moi.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []) }, moi.privateKey, 256));
  const ikm = await hkdf(deb64(sub.auth), secret, colle(enc("WebPush: info\0"), ua, pub), 32), cek = await hkdf(sel, ikm, enc("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(sel, ikm, enc("Content-Encoding: nonce\0"), 12);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), colle(enc(texte), new Uint8Array([2]))));
  return colle(sel, new Uint8Array([0, 0, 16, 0, 65]), pub, c);
}
export async function signe(k, endpoint, contact) {
  const t = b64(enc(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." + b64(enc(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contact })));
  const s = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await crypto.subtle.importKey("jwk", k.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]), enc(t));
  return `vapid t=${t}.${b64(s)}, k=${k.pub}`;
}
export async function pousse(k, sub, o, contact) {
  const r = await fetch(sub.endpoint, { method: "POST", headers: { authorization: await signe(k, sub.endpoint, contact), ttl: "45", urgency: "high", "content-encoding": "aes128gcm", "content-type": "application/octet-stream" }, body: await chiffre(sub, JSON.stringify(o)), redirect: "manual" });
  return r.status;
}
