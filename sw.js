/* Spin Saga v118 service worker cache. Includes local artwork and app shell. */
const CACHE = "spin-saga-v118";
const FILES = ["./", "index.html", "wheel-center-logo.png", "brand-logo.webp", "steamgriddb-worker/worker.js", "steamgriddb-worker/SETUP.txt"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.filter((file) => file !== "steamgriddb-worker/worker.js" && file !== "steamgriddb-worker/SETUP.txt"))));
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
  }).catch(() => caches.match(event.request).then((cached) => cached || caches.match("index.html"))));
});
