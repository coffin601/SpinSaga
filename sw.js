/* =====================================================================================================
   SPIN SAGA - SERVICE WORKER  (sw.js)
   Read the DEVELOPER GUIDE comment at the top of index.html first; this file is one small piece of that project.

   WHAT THIS DOES
   - Makes the site installable/offline-capable as a Home Screen app (iPhone) and on the AYN Thor Max (Android).
   - Strategy: NETWORK FIRST for same-origin files (index.html, manifest, icons). Every open fetches the newest copy from
     GitHub Pages and stores it in the cache; if the network is unavailable the cached copy is served instead, and for any
     page navigation it falls back to the cached index.html. So updates reach people on their next open without them doing
     anything, and the app still opens offline.
   - Cross-origin requests are never touched: GitHub API (sync/sign-in), RetroAchievements (API + media), libretro cover art
     and Google Fonts all go straight to the network. Only GET requests are handled.
   - Saved data (progress, log, RA key, sync token) lives in localStorage inside index.html, NOT here. This file never reads
     or writes user data, so changing or breaking it cannot lose anyone's saves.

   HOW TO RELEASE (the owner uploads index.html and sw.js to GitHub Pages from a phone)
   1. Bump CACHE below by one (spin-saga-v69 -> v70). A new name is what makes installed copies drop the old cache.
   2. Upload index.html and sw.js together. Hard-refresh or reopen the app once to pick it up.
   FILES list: the app shell cached at install time. Paths are relative to this file. manifest.webmanifest and the icons/
   folder are separate static files uploaded once; the selected-console purple vortex selector with the official Spin Saga emblem embedded in the HTML is rendered locally with CSS (name "Spin Saga", standalone, purple #1b0f2b; icons 180/192/512 px of the
   coffin logo). If you add a new same-origin file the app needs offline, add it to FILES; otherwise the network-first
   handler caches it automatically the first time it loads.

   LIFECYCLE
   install  -> pre-cache FILES, skipWaiting() so the new worker activates immediately.
   activate -> delete every cache whose name is not CACHE, clients.claim() to take over open pages.
   fetch    -> described above.
   The page registers this worker at the very end of index.html (<script>navigator.serviceWorker.register('sw.js')</script>).
   ===================================================================================================== */
const CACHE = "spin-saga-v70";
const FILES = ["./", "index.html", "manifest.webmanifest", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const sameOrigin = new URL(e.request.url).origin === location.origin;
  if (!sameOrigin) return; // cover art and fonts go straight to the network
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && sameOrigin) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match("index.html")))
  );
});
