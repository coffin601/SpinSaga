// Spin Saga SteamGridDB bridge — Cloudflare Worker (module syntax)
// Configure SGDB_API_KEY as a Worker SECRET and ALLOWED_ORIGINS as a REQUIRED comma-separated exact-origin allow-list (no wildcard).
const API = "https://www.steamgriddb.com/api/v2";
const ART_CACHE_TTL = 7 * 24 * 60 * 60;

function configuredOrigins(env) {
  const raw = typeof env.ALLOWED_ORIGINS === "string" ? env.ALLOWED_ORIGINS : "";
  const entries = raw.split(",").map(value => value.trim()).filter(Boolean);
  // Wildcards and malformed origins fail closed. "null" is supported only when
  // explicitly added for local file:// testing; never enable it for a public site.
  if (!entries.length || entries.includes("*")) return [];
  return entries.filter(value => {
    if (value === "null") return true;
    try {
      const parsed = new URL(value);
      const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
      return parsed.origin === value && (parsed.protocol === "https:" || (local && parsed.protocol === "http:"));
    } catch (error) { return false; }
  });
}
function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff"
  };
}

function json(data, status, cors, cacheControl) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": cacheControl || "no-store" }
  });
}
function norm(value) {
  return String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function scoreName(a, b) {
  a = norm(a); b = norm(b); if (!a || !b) return 0; if (a === b) return 1;
  const aa = a.split(" ").filter(Boolean), bb = b.split(" ").filter(Boolean);
  const overlap = aa.filter(word => bb.includes(word)).length;
  const tokenScore = overlap / Math.max(aa.length, bb.length);
  const prefixPenalty = (a.startsWith(b) || b.startsWith(a)) ? 0.08 : 0;
  return Math.max(0, tokenScore - prefixPenalty);
}
function chooseGame(items, title) {
  if (!Array.isArray(items) || !items.length) return null;
  const wanted = norm(title);
  const exact = items.find(item => norm(item.name) === wanted);
  if (exact) return exact;
  const ranked = items.map(item => ({ item, score: scoreName(item.name, title) })).sort((a, b) => b.score - a.score);
  // Avoid silently attaching art for a similarly named sequel, remake, or edition.
  if (!ranked.length || ranked[0].score < 0.84) return null;
  if (ranked[1] && ranked[0].score - ranked[1].score < 0.10) return null;
  return ranked[0].item;
}
function chooseImage(items, kind) {
  if (!Array.isArray(items)) return null;
  return items.filter(item => item && typeof item.url === "string" && item.url.startsWith("https://"))
    .map(item => {
      const ratio = Number(item.width || 0) / Math.max(1, Number(item.height || 1));
      const target = kind === "hero" ? 2.25 : 3.0;
      const shape = Math.max(0, 1 - Math.abs(ratio - target) / target) * (kind === "hero" ? 90 : 28);
      const votes = Number(item.score || item.upvotes || 0);
      return { item, rank: votes + shape + Math.min(30, Number(item.width || 0) / 100) };
    }).sort((a, b) => b.rank - a.rank)[0]?.item || null;
}
async function sgdb(path, key) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let response;
  try {
    response = await fetch(API + path, {
      headers: { "Authorization": `Bearer ${key}`, "Accept": "application/json" },
      signal: controller.signal
    });
  } catch (error) {
    if (error && error.name === "AbortError") {
      const timeout = new Error("SteamGridDB did not respond within 12 seconds."); timeout.status = 504; throw timeout;
    }
    const network = new Error("Couldn't reach SteamGridDB from the artwork Worker."); network.status = 502; throw network;
  } finally {
    clearTimeout(timer);
  }
  let payload = {};
  try { payload = await response.json(); } catch (e) {}
  if (!response.ok || payload.success === false) {
    const message = (payload.errors && payload.errors.join(", ")) ||
      (response.status === 401 ? "SteamGridDB rejected the API key. Check the SGDB_API_KEY Worker secret." :
       response.status === 429 ? "SteamGridDB rate limit reached. Try again later." : `SteamGridDB returned HTTP ${response.status}.`);
    const error = new Error(message); error.status = response.status || 502; throw error;
  }
  return Array.isArray(payload.data) ? payload.data : [];
}
function cacheKey(request, title) {
  const url = new URL(request.url);
  return new Request(url.origin + "/__spin_saga_cache/artwork/" + encodeURIComponent(norm(title)) + "?origin=" + encodeURIComponent(request.headers.get("Origin") || "none"));
}
async function cacheRead(request, title) {
  try {
    if (typeof caches === "undefined" || !caches.default) return null;
    return await caches.default.match(cacheKey(request, title));
  } catch (e) { return null; }
}
async function cacheWrite(request, title, response, ttl) {
  try {
    if (typeof caches === "undefined" || !caches.default) return;
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", `public, max-age=${ttl}`);
    await caches.default.put(cacheKey(request, title), new Response(await response.clone().text(), {
      status: response.status, headers
    }));
  } catch (e) {}
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowed = configuredOrigins(env);
    // CORS is not authentication, but a strict allow-list prevents ordinary
    // browser pages on other origins from using this Worker. No wildcard default.
    if (!origin || !allowed.includes(origin)) {
      return json({ ok: false, error: "This site origin is not allowed. Set ALLOWED_ORIGINS to the exact HTTPS origin of your Spin Saga website." }, 403, {
        "Vary": "Origin", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store"
      });
    }
    const cors = corsHeaders(origin);
    if (request.method === "OPTIONS") {
      const requestedMethod = request.headers.get("Access-Control-Request-Method") || "";
      if (requestedMethod && ["GET", "POST"].indexOf(requestedMethod) < 0) {
        return json({ ok: false, error: "This request method is not allowed." }, 405, cors);
      }
      return new Response(null, { status: 204, headers: cors });
    }
    const url = new URL(request.url);
    const route = url.pathname.replace(/\/$/, "") || "/";

    if (request.method === "GET" && route === "/health") {
      if (!env.SGDB_API_KEY) return json({ ok: true, service: "steamgriddb", configured: false, upstream: false }, 200, cors);
      if (url.searchParams.get("check") === "upstream") {
        try {
          await sgdb("/search/autocomplete/Portal%202", env.SGDB_API_KEY);
          return json({ ok: true, service: "steamgriddb", configured: true, upstream: true }, 200, cors);
        } catch (error) {
          return json({ ok: false, service: "steamgriddb", configured: true, upstream: false, error: error.message || "SteamGridDB authentication check failed." }, error.status === 401 ? 401 : 502, cors);
        }
      }
      return json({ ok: true, service: "steamgriddb", configured: true, upstream: null }, 200, cors);
    }

    if (request.method !== "POST" || route !== "/artwork") {
      return json({ ok: false, error: "Not found. Use GET /health or POST /artwork." }, 404, cors);
    }
    if (!env.SGDB_API_KEY) return json({ ok: false, error: "Worker secret SGDB_API_KEY is not configured." }, 503, cors);
    const contentType = request.headers.get("Content-Type") || "";
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) return json({ ok: false, error: "Content-Type must be application/json." }, 415, cors);
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (contentLength > 4096) return json({ ok: false, error: "Request body is too large." }, 413, cors);
    let rawBody = "", body = {};
    try { rawBody = await request.text(); } catch (e) { return json({ ok: false, error: "Request body could not be read." }, 400, cors); }
    if (new TextEncoder().encode(rawBody).byteLength > 4096) return json({ ok: false, error: "Request body is too large." }, 413, cors);
    try { body = JSON.parse(rawBody); } catch (e) { return json({ ok: false, error: "Request body must be JSON." }, 400, cors); }
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.title !== "string") return json({ ok: false, error: "Request body must include a game title as text." }, 400, cors);
    const title = body.title.trim().slice(0, 140);
    if (!title) return json({ ok: false, error: "A game title is required." }, 400, cors);

    const cached = await cacheRead(request, title);
    if (cached) return new Response(cached.body, { status: cached.status, headers: cached.headers });

    try {
      const matches = await sgdb("/search/autocomplete/" + encodeURIComponent(title), env.SGDB_API_KEY);
      const game = chooseGame(matches, title);
      if (!game) {
        const result = json({ ok: true, matched: false, title }, 200, cors);
        await cacheWrite(request, title, result, 24 * 60 * 60);
        return result;
      }
      const [heroes, logos] = await Promise.all([
        sgdb("/heroes/game/" + encodeURIComponent(game.id) + "?types=static", env.SGDB_API_KEY).catch(() => []),
        sgdb("/logos/game/" + encodeURIComponent(game.id) + "?types=static", env.SGDB_API_KEY).catch(() => [])
      ]);
      const hero = chooseImage(heroes, "hero");
      const logo = chooseImage(logos, "logo");
      const result = json({ ok: true, matched: true, gameId: game.id, matchedName: game.name, hero: hero?.url || "", logo: logo?.url || "" }, 200, cors);
      await cacheWrite(request, title, result, ART_CACHE_TTL);
      return result;
    } catch (error) {
      return json({ ok: false, error: error.message || "SteamGridDB lookup failed." }, error.status || 502, cors);
    }
  }
};
