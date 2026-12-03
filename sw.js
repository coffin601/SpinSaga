/* Spin Saga v153 Wheel Logo & Homepage Copy preview service worker. */
const CACHE = "spin-saga-v153-preview";
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "wheel-center-logo.png",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/favicon-32.png"
];
self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "CACHE_LEGACY_WHEEL_LOGO") return;
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add("wheel-center-logo.png").catch(() => null)));
});
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  // Only remove older Spin Saga caches. Other apps can share this site's origin
  // (for example, when the app is hosted below a project path).
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key !== CACHE && key.indexOf("spin-saga-") === 0).map((key) => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (response.ok) {
      // Keep the cache write inside the respondWith promise so the worker cannot
      // be terminated before a newly fetched resource is stored on mobile.
      return caches.open(CACHE)
        .then((cache) => cache.put(event.request, response.clone()))
        .then(() => response, () => response);
    }
    return response;
  }).catch(() => caches.match(event.request).then((cached) => {
    if (cached) return cached;
    // Resolve the app shell against this worker's scope so project-page deployments
    // do not accidentally look for index.html at the domain root.
    if (event.request.mode === "navigate") return caches.match(new URL("index.html", self.registration.scope).href);
    return new Response("Offline: this resource is not cached.", {
      status: 504,
      statusText: "Offline",
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  })));
});
