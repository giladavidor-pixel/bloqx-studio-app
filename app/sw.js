// Offline cache for the installed app. Bump VERSION on every release.
const VERSION = "bloqx-shop-view-0.6.0";
const SHELL = ["index.html", "ar/index.html", "ar/ar.js", "design/tokens.css", "design/Inter-Variable.woff2", "manifest.webmanifest", "vendor/three.min.js", "vendor/GLTFLoader.js", "vendor/RoomEnvironment.js", "vendor/fflate.min.js", "vendor/USDZExporter.js", "vendor/jspdf.umd.min.js", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  // network first for the page, so a new release shows at once; cache first for the rest
  if (r.mode === "navigate") { e.respondWith(fetch(r).then(x => { const c = x.clone(); caches.open(VERSION).then(k => k.put(r, c)); return x; }).catch(() => caches.match(r).then(x => x || caches.match("index.html")))); return; }
  e.respondWith(caches.match(r).then(x => x || fetch(r).then(y => { if (y.ok) { const c = y.clone(); caches.open(VERSION).then(k => k.put(r, c)); } return y; })));
});
