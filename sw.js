/* Spin Saga v146 Achievements page redesign preview service worker. */
const CACHE = "spin-saga-v146-preview";
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "wheel-center-logo.png",
  "brand-logo.webp",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/favicon-32.png"
];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (response.ok) caches.open(CACHE).then((cache) => cache.put(event.request, response.clone()));
    return response;
  }).catch(() => caches.match(event.request).then((cached) => {
    if (cached) return cached;
    // Only navigation requests should fall back to the app shell. Returning index.html
    // for a missing image, icon, script, or stylesheet gives that asset the wrong content type.
    if (event.request.mode === "navigate") return caches.match("index.html");
    return new Response("Offline: this resource is not cached.", {
      status: 504,
      statusText: "Offline",
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  })));
});
