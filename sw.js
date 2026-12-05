// Hält die App-Dateien für den schnellen Start bereit. Daten aus der Datenbank werden nie zwischengespeichert.
// Bei jeder neuen Version STAND hochzählen, dann holen sich alle Handys die neuen Dateien.
const STAND = "appbox-handy-6";
const DATEIEN = ["./", "index.html", "style.css", "app.js", "config.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png",
  "fonts/inter.woff2", "fonts/sora.woff2", "fonts/jetbrains-mono.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(STAND).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== STAND).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Erst aus dem Netz (damit Updates sofort da sind), ohne Netz aus dem Zwischenspeicher
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const kopie = r.clone();
      caches.open(STAND).then(c => c.put(e.request, kopie));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html")))
  );
});
