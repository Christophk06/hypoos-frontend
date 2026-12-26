// Ouverture – Service Worker: App-Oberfläche offline verfügbar, Daten immer frisch vom Server.
// Dateien dieser Seite: erst Netzwerk (neueste Version), bei Funkloch aus dem Speicher.
// Bibliotheken liegen seit 12/2026 selbst gehostet unter vendor/ (gleiche Herkunft).
// Server-Anfragen (API) werden nie zwischengespeichert.
const CACHE = "ouverture-v7";
const SHELL = ["./", "index.html", "i18n.js", "app.js", "payroll.js", "holidays.js", "vendor/react-18.3.1.min.js", "vendor/react-dom-18.3.1.min.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "fonts/fonts.css", "fonts/inter-latin-400-normal.woff2", "fonts/inter-latin-600-normal.woff2", "fonts/space-grotesk-latin-700-normal.woff2"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const cdn = /(^|\.)(googleapis\.com|gstatic\.com)$/.test(url.hostname);
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match("index.html"))));
  } else if (cdn) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});

// Push-Benachrichtigungen (Dienstplan, Anträge, Technik-Meldungen, Übergabebuch)
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "Ouverture", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Ouverture", {
    body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", tag: d.tag || undefined, data: { url: d.url || "./" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if ("focus" in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
