/* Spin Saga V1.2.0 Preview desktop home refinement service worker. */
const CACHE = "spin-saga-stella3-stats2-ui7-home6-plum1-daily2-keno4-poker1-spinfx2-blackjack9-entry2-economy7-questui4-chapters2-regalia2-library2-ra1-nocabinet-spin-saga-v1.2.0-desktop-redesign-r17";
const FILES = ["interface.css?v=7","blackjack.js?v=2","poker.js?v=1","keno.js?v=4","keno-table.js?v=4","keno.css?v=2","casino-dealers.jpg","blackjack-dealer.js?v=4","blackjack-table.js?v=7","blackjack.css?v=7","Spin-Saga-Plum.svg","blackjackcat.png","kitten-guide.png","casino-lobby.webp","casino-exterior.webp","casino.css?v=3","release-data.js?v=2","library.css?v=3","icons/letter-F.webp","icons/letter-E.webp","icons/letter-D.webp","icons/letter-C.webp","icons/letter-B.webp","icons/letter-A.webp","icons/letter-S.webp","icons/letter-SS.webp","icons/letter-SSS.webp","quest-loop.js?v=16","quest-loop.css?v=daily2","chapter-gold.js","chapter-gold.css?v=regalia1","chapter-ranks.js?v=regalia3","chapter-ranks.css?v=regalia2","scenery.css?v=home6","sky-tide.webp","sky-wood.webp","sky-rose.webp","sky-falls.webp","familiar-live/rig.js?v=stella2", "familiar-live/paws.webp","familiar-live/Familiar.moc3", "familiar-live/texture_00.png?v=stella1", "familiar-live/Curious.motion3.json","kitten-motion.webp?v=stella1","companion-audio.js?v=echo2","sounds/purr.mp3","sounds/portal.mp3?v=2","sounds/star.mp3","sounds/quest.mp3?v=2","sounds/victory.mp3","window-seat.webp","companion.css?v=stella1","companion.js?v=stella5","housing.css?v=guild1","home-0.webp","home-1.webp","home-2.webp","home-3.webp","home-4.webp","familiar.js?v=journal1","vesper-logo.webp","heraldry.svg","sky-nav.svg","demo.js?v=sync2","citadel.css", "quest-rpg.webp", "astrolabe.svg", "court.css", "badge-shield.svg", "cinzel.ttf", "filigree.svg", "saga.css", "cloud-config.js","supabase.js","cloud.js?v=chapters2","cloud.css", "brand-logo.webp",
  "./",
  "manifest.webmanifest",
  "wheel-center-logo.png",
  "wheel-center-logo.webp",
  "icons/quest-emblems.webp",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/favicon-32.png"
];
self.addEventListener("install", (event) => {
  // Fetch a fresh app shell for each versioned install, bypassing stale HTTP cache entries.
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(FILES.map((file) => {
    const asset = ["filigree.svg","saga.css","court.css"].includes(file) ? file+"?v=steel1" : file==="sky-nav.svg" ? file+"?v=3" : file==="citadel.css" ? file+"?v=sky-nav4" : file==="astrolabe.svg" ? file+"?v=rim1" : file==="cloud.css" ? file+"?v=plain2" : file;
    const target = new URL(asset, self.registration.scope).href;
    return fetch(new Request(target, { cache: "reload" })).then((response) => {
      if (!response.ok) throw new Error("Precache failed: " + file);
      return cache.put(target, response);
    });
  }))));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  // Only remove older caches belonging to Spin Saga. Other apps can share this origin.
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key !== CACHE && key.indexOf("spin-saga-") === 0).map((key) => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  // Console wordmarks are hosted on Wikimedia. Cache successful image responses
  // (including opaque no-cors image responses) so logos that loaded online remain
  // available to the wheel when the installed app is later opened offline.
  if (url.origin === "https://upload.wikimedia.org" && event.request.destination === "image") {
    const updateLogo = caches.open(CACHE).then((cache) => fetch(event.request).then((response) => {
      if (response && (response.ok || response.type === "opaque")) {
        // A browser cache-policy edge case must never prevent the logo from
        // displaying online; caching is best-effort, display is primary.
        return cache.put(event.request, response.clone()).then(() => response, () => response);
      }
      return response;
    }).catch(() => null));
    event.waitUntil(updateLogo.then(() => undefined));
    event.respondWith(caches.open(CACHE).then((cache) => cache.match(event.request)).then((cached) => {
      if (cached) return cached;
      return updateLogo.then((response) => response || new Response("Offline: console logo is not cached yet.", {
        status: 504,
        statusText: "Offline",
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      }));
    }));
    return;
  }

  if (url.origin !== location.origin || url.searchParams.has("code") || url.searchParams.has("error")) return;

  // Stale-while-revalidate: installed launches render from the local app shell
  // immediately, while the newest same-origin response refreshes the cache in
  // the background. A versioned service-worker install preloads each new release.
  const updatePromise = fetch(event.request).then((response) => {
    if (!response || !response.ok) return response;
    return caches.open(CACHE)
      .then((cache) => cache.put(event.request, response.clone()))
      .then(() => response, () => response);
  }).catch(() => null);
  event.waitUntil(updatePromise.then(() => undefined));

  event.respondWith(caches.open(CACHE).then((cache) => {
    return Promise.all([
      cache.match(event.request),
      event.request.mode === "navigate" ? cache.match(new URL("./", self.registration.scope).href) : Promise.resolve(null),
      event.request.mode === "navigate" ? cache.match(new URL("index.html", self.registration.scope).href) : Promise.resolve(null)
    ]).then((matches) => {
      const cached = matches[0] || matches[1] || matches[2];
      if (cached) return cached;
      return updatePromise.then((response) => {
        if (response) return response;
        if (event.request.mode === "navigate") {
          return cache.match(new URL("./", self.registration.scope).href).then((shell) => shell || cache.match(new URL("index.html", self.registration.scope).href));
        }
        return new Response("Offline: this resource is not cached.", {
          status: 504,
          statusText: "Offline",
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      });
    });
  }));
});

