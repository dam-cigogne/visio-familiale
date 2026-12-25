/* Sert seulement aux notifications d'appel. Rien n'est gardé en cache, sauf l'adresse personnelle de cet appareil. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.titre || "Visio Family", { body: d.texte || "Quelqu’un de la famille appelle", icon: "/icons/icone-192.png", badge: "/icons/icone-192.png", tag: d.tag || "appel", renotify: true, requireInteraction: true, vibrate: [400, 200, 400, 200, 400] }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) if (new URL(c.url).pathname.startsWith("/f/")) { try { return await c.focus(); } catch {} }
    const r = await (await caches.open("visio")).match("/_chemin"); return self.clients.openWindow(r ? await r.text() : "/");
  })());
});
