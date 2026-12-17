const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// Cloudflare Workers caps a single Web Crypto PBKDF2 operation at 100,000 rounds.
// Chain six domain-separated derivations to retain the intended 600,000-round work factor.
const PASSWORD_ITERATIONS_PER_ROUND = 100000;
const PASSWORD_HASH_ROUNDS = 6;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_STATE_BYTES = 1500 * 1024;
const encoder = new TextEncoder();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers }
  });
}
function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Owner-Recovery-Key",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim().replace(/\/$/, "")).filter(Boolean);
}
function bytesToB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function b64ToBytes(value) {
  const bin = atob(value);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function randomBytes(length) {
  const out = new Uint8Array(length);
  crypto.getRandomValues(out);
  return out;
}
function randomId(bytes = 24) {
  return Array.from(randomBytes(bytes), b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", typeof value === "string" ? encoder.encode(value) : value));
}
function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function passwordHash(password, saltB64) {
  const salt = saltB64 ? b64ToBytes(saltB64) : randomBytes(16);
  let input = encoder.encode(password);
  for (let round = 0; round < PASSWORD_HASH_ROUNDS; round++) {
    const roundSalt = new Uint8Array(salt.length + 1);
    roundSalt.set(salt);
    roundSalt[salt.length] = round;
    const material = await crypto.subtle.importKey("raw", input, "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: roundSalt, iterations: PASSWORD_ITERATIONS_PER_ROUND, hash: "SHA-256" }, material, 256);
    input = new Uint8Array(bits);
  }
  return { salt: bytesToB64(salt), hash: bytesToB64(input) };
}
async function verifyPassword(password, salt, expected) {
  const actual = await passwordHash(password, salt);
  return equalBytes(b64ToBytes(actual.hash), b64ToBytes(expected));
}
function normalizeUsername(value) {
  return String(value || "").trim().replace(/^@/, "").toLowerCase();
}
function validUsername(value) { return /^[a-z0-9_]{3,20}$/.test(value); }
function cleanText(value, max) {
  return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
function validPassword(value) { return typeof value === "string" && value.length >= 10 && value.length <= 128; }
function makeRecoveryCode() {
  const hex = Array.from(randomBytes(20), b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.match(/.{1,8}/g).join("-");
}
function normalizeRecoveryCode(value) { return String(value || "").replace(/[^a-f0-9]/gi, "").toUpperCase(); }
function profileObject(row) {
  return {
    username: row.username,
    displayName: row.display_name || row.username,
    bio: row.bio || "",
    visibility: row.visibility || "private",
    badges: safeBadges(row.profile_badges),
    createdAt: Number(row.created_at) || 0
  };
}
function safeBadges(value) {
  let input = [];
  try { input = typeof value === "string" ? JSON.parse(value) : value; } catch (e) { input = []; }
  if (!Array.isArray(input)) return [];
  return input.slice(0, 3).map(b => ({
    id: cleanText(b && b.id, 100),
    k: cleanText(b && b.k, 180),
    title: cleanText(b && b.title, 100),
    platform: cleanText(b && b.platform, 24),
    rarity: ["common", "uncommon", "rare", "epic", "legendary"].includes(b && b.rarity) ? b.rarity : "common"
  })).filter(b => b.id && b.title);
}
async function readJson(request, max = MAX_BODY_BYTES) {
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > max) throw Object.assign(new Error("Request body is too large."), { status: 413 });
  const raw = await request.text();
  if (encoder.encode(raw).byteLength > max) throw Object.assign(new Error("Request body is too large."), { status: 413 });
  try { return JSON.parse(raw || "{}"); }
  catch (e) { throw Object.assign(new Error("Request body must be valid JSON."), { status: 400 }); }
}
async function authUser(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token || token.length < 32 || token.length > 200) return null;
  const tokenHash = bytesToB64(await sha256(token));
  const now = Date.now();
  const row = await env.DB.prepare(
    "SELECT u.id,u.username,u.display_name,u.bio,u.visibility,u.profile_badges,u.created_at,s.token_hash " +
    "FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?"
  ).bind(tokenHash, now).first();
  if (!row) return null;
  return { row, tokenHash, token };
}
async function newSession(env, userId) {
  const token = randomId(32);
  const tokenHash = bytesToB64(await sha256(token));
  const now = Date.now();
  await env.DB.prepare("INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)")
    .bind(tokenHash, userId, now, now + SESSION_TTL_MS).run();
  return token;
}
async function loginBucket(request, username) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  return bytesToB64(await sha256(ip + ":" + username));
}
async function enforceLoginLimit(request, env, username) {
  const now = Date.now();
  await env.DB.prepare("DELETE FROM login_attempts WHERE created_at<?").bind(now - 24 * 60 * 60 * 1000).run();
  const bucket = await loginBucket(request, username);
  const since = now - 15 * 60 * 1000;
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE attempt_key=? AND created_at>?")
    .bind(bucket, since).first();
  if (Number(count && count.n) >= 8) return { bucket, blocked: true };
  await env.DB.prepare("INSERT INTO login_attempts (attempt_key,created_at) VALUES (?,?)").bind(bucket, Date.now()).run();
  return { bucket, blocked: false };
}
async function removeLoginAttempts(env, bucket) {
  await env.DB.prepare("DELETE FROM login_attempts WHERE attempt_key=?").bind(bucket).run();
}
async function enforceActionLimit(request, env, action, maximum, windowMs) {
  const now = Date.now();
  await env.DB.prepare("DELETE FROM login_attempts WHERE created_at<?").bind(now - 24 * 60 * 60 * 1000).run();
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const bucket = bytesToB64(await sha256(action + ":" + ip));
  const since = now - windowMs;
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE attempt_key=? AND created_at>?")
    .bind(bucket, since).first();
  if (Number(count && count.n) >= maximum) return true;
  await env.DB.prepare("INSERT INTO login_attempts (attempt_key,created_at) VALUES (?,?)").bind(bucket, Date.now()).run();
  return false;
}
async function issueRecoveryCode(env, userId) {
  const code = makeRecoveryCode();
  const digest = bytesToB64(await sha256(normalizeRecoveryCode(code)));
  await env.DB.prepare("UPDATE users SET recovery_hash=?,updated_at=? WHERE id=?").bind(digest, Date.now(), userId).run();
  return code;
}
async function requireUser(request, env) {
  const auth = await authUser(request, env);
  if (!auth) return { error: json({ ok: false, error: "Your Spin Saga session has expired. Sign in again." }, 401) };
  return { auth };
}
async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const method = request.method;
  if (method === "GET" && path === "/health") return json({ ok: true, service: "spin-saga-accounts", version: 1 });

  if (method === "POST" && path === "/api/register") {
    const body = await readJson(request);
    const username = normalizeUsername(body.username);
    const password = body.password;
    if (!validUsername(username)) return json({ ok: false, error: "Username must be 3–20 characters using letters, numbers, or underscores." }, 400);
    if (!validPassword(password)) return json({ ok: false, error: "Use a password or passphrase between 10 and 128 characters." }, 400);
    if (await enforceActionLimit(request, env, "register", 5, 60 * 60 * 1000)) return json({ ok: false, error: "Too many account creation attempts from this network. Try again later." }, 429);
    const hashed = await passwordHash(password);
    const id = randomId(16), now = Date.now(), recoveryCode = makeRecoveryCode();
    const recoveryHash = bytesToB64(await sha256(normalizeRecoveryCode(recoveryCode)));
    try {
      await env.DB.prepare(
        "INSERT INTO users (id,username,display_name,bio,visibility,profile_badges,password_salt,password_hash,recovery_hash,created_at,updated_at) " +
        "VALUES (?,?,?,?,?,?,?,?,?,?,?)"
      ).bind(id, username, username, "", "private", "[]", hashed.salt, hashed.hash, recoveryHash, now, now).run();
    } catch (e) {
      if (String(e && e.message).toLowerCase().includes("unique")) return json({ ok: false, error: "That username is already taken." }, 409);
      throw e;
    }
    const token = await newSession(env, id);
    const row = await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(id).first();
    return json({ ok: true, token, profile: profileObject(row), recoveryCode, expiresAt: now + SESSION_TTL_MS }, 201);
  }

  if (method === "POST" && path === "/api/login") {
    const body = await readJson(request);
    const username = normalizeUsername(body.username);
    const password = body.password;
    if (!validUsername(username) || typeof password !== "string" || password.length > 128) return json({ ok: false, error: "Username or password is incorrect." }, 401);
    const limit = await enforceLoginLimit(request, env, username);
    if (limit.blocked) return json({ ok: false, error: "Too many attempts. Try again in 15 minutes." }, 429);
    const row = await env.DB.prepare("SELECT * FROM users WHERE username=?").bind(username).first();
    // Run the same password derivation for unknown usernames to reduce account-enumeration timing leaks.
    const dummySalt = bytesToB64(new Uint8Array(16));
    const dummyHash = bytesToB64(new Uint8Array(32));
    const ok = row ? await verifyPassword(password, row.password_salt, row.password_hash) : await verifyPassword(password, dummySalt, dummyHash);
    if (!ok || !row) return json({ ok: false, error: "Username or password is incorrect." }, 401);
    await removeLoginAttempts(env, limit.bucket);
    const token = await newSession(env, row.id);
    return json({ ok: true, token, profile: profileObject(row), expiresAt: Date.now() + SESSION_TTL_MS });
  }

  if (method === "POST" && path === "/api/recovery/use") {
    const body = await readJson(request);
    const username = normalizeUsername(body.username);
    const recoveryCode = normalizeRecoveryCode(body.recoveryCode);
    const newPassword = body.newPassword;
    if (!validUsername(username) || !/^[A-F0-9]{40}$/.test(recoveryCode) || !validPassword(newPassword)) return json({ ok: false, error: "Check your username, recovery code, and new password." }, 400);
    if (await enforceActionLimit(request, env, "recovery-use", 5, 15 * 60 * 1000)) return json({ ok: false, error: "Too many recovery attempts. Try again in 15 minutes." }, 429);
    const row = await env.DB.prepare("SELECT id,recovery_hash FROM users WHERE username=?").bind(username).first();
    if (!row || !row.recovery_hash) return json({ ok: false, error: "Those recovery details were not accepted." }, 401);
    const actual = await sha256(recoveryCode);
    const expected = b64ToBytes(row.recovery_hash);
    if (!equalBytes(actual, expected)) return json({ ok: false, error: "Those recovery details were not accepted." }, 401);
    const hashed = await passwordHash(newPassword);
    const newRecoveryCode = makeRecoveryCode();
    const recoveryHash = bytesToB64(await sha256(normalizeRecoveryCode(newRecoveryCode)));
    const now = Date.now();
    // The old hash is part of the UPDATE predicate: only one concurrent request can consume this code.
    const consumed = await env.DB.prepare("UPDATE users SET password_salt=?,password_hash=?,recovery_hash=?,updated_at=? WHERE id=? AND recovery_hash=? RETURNING id")
      .bind(hashed.salt, hashed.hash, recoveryHash, now, row.id, row.recovery_hash).first();
    if (!consumed) return json({ ok: false, error: "Those recovery details were not accepted. The code may already have been used." }, 401);
    await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(row.id).run();
    return json({ ok: true, message: "Password reset. Your previous recovery code has been used and replaced.", recoveryCode: newRecoveryCode });
  }

  if (method === "POST" && path === "/api/admin/recovery") {
    if (await enforceActionLimit(request, env, "admin-recovery", 3, 15 * 60 * 1000)) return json({ ok: false, error: "Too many owner recovery requests. Try again in 15 minutes." }, 429);
    const configuredKey = String(env.OWNER_RECOVERY_KEY || "");
    const suppliedKey = String(request.headers.get("X-Owner-Recovery-Key") || "");
    if (configuredKey.length < 32 || !equalBytes(encoder.encode(configuredKey), encoder.encode(suppliedKey))) {
      return json({ ok: false, error: "Owner recovery is not configured or the owner key was not accepted." }, 403);
    }
    const body = await readJson(request);
    const username = normalizeUsername(body.username);
    const newPassword = body.temporaryPassword;
    if (!validUsername(username) || !validPassword(newPassword)) return json({ ok: false, error: "Enter a valid username and a temporary password of 10–128 characters." }, 400);
    const row = await env.DB.prepare("SELECT id FROM users WHERE username=?").bind(username).first();
    if (!row) return json({ ok: false, error: "No account exists with that username." }, 404);
    const hashed = await passwordHash(newPassword);
    const recoveryCode = makeRecoveryCode();
    const recoveryHash = bytesToB64(await sha256(normalizeRecoveryCode(recoveryCode)));
    const now = Date.now();
    await env.DB.prepare("UPDATE users SET password_salt=?,password_hash=?,recovery_hash=?,updated_at=? WHERE id=?")
      .bind(hashed.salt, hashed.hash, recoveryHash, now, row.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id=?").bind(row.id).run();
    return json({ ok: true, message: "Access reset. All existing sessions were revoked. The user's previous password was not read or returned.", recoveryCode });
  }

  if (method === "GET" && path.startsWith("/api/profile/")) {
    let profileName = "";
    try { profileName = decodeURIComponent(path.slice("/api/profile/".length)); } catch (e) { return json({ ok: false, error: "Profile not found." }, 404); }
    const username = normalizeUsername(profileName);
    if (!validUsername(username)) return json({ ok: false, error: "Profile not found." }, 404);
    const row = await env.DB.prepare("SELECT * FROM users WHERE username=? AND visibility='public'").bind(username).first();
    if (!row) return json({ ok: false, error: "Profile not found or is private." }, 404);
    return json({ ok: true, profile: {
      username: row.username,
      displayName: row.display_name || row.username,
      bio: row.bio || "",
      badges: safeBadges(row.profile_badges)
    } });
  }

  if (method === "POST" && path === "/api/logout") {
    const checked = await requireUser(request, env);
    if (checked.error) return checked.error;
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(checked.auth.tokenHash).run();
    return json({ ok: true });
  }

  const checked = await requireUser(request, env);
  if (checked.error) return checked.error;
  const { auth } = checked;

  if (method === "GET" && path === "/api/me") return json({ ok: true, profile: profileObject(auth.row) });

  if (method === "PATCH" && path === "/api/profile") {
    const body = await readJson(request, 16 * 1024);
    const displayName = cleanText(body.displayName, 28) || auth.row.username;
    const bio = cleanText(body.bio, 160);
    const visibility = body.visibility === "public" ? "public" : "private";
    const badges = safeBadges(body.badges);
    await env.DB.prepare("UPDATE users SET display_name=?,bio=?,visibility=?,profile_badges=?,updated_at=? WHERE id=?")
      .bind(displayName, bio, visibility, JSON.stringify(badges), Date.now(), auth.row.id).run();
    const row = await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(auth.row.id).first();
    return json({ ok: true, profile: profileObject(row) });
  }

  if (method === "POST" && path === "/api/password") {
    const body = await readJson(request, 16 * 1024);
    if (!validPassword(body.newPassword) || typeof body.currentPassword !== "string") return json({ ok: false, error: "Use a new password between 10 and 128 characters and enter your current password." }, 400);
    const row = await env.DB.prepare("SELECT password_salt,password_hash FROM users WHERE id=?").bind(auth.row.id).first();
    if (!await verifyPassword(body.currentPassword, row.password_salt, row.password_hash)) return json({ ok: false, error: "Your current password was not accepted." }, 401);
    const hashed = await passwordHash(body.newPassword);
    await env.DB.prepare("UPDATE users SET password_salt=?,password_hash=?,updated_at=? WHERE id=?").bind(hashed.salt, hashed.hash, Date.now(), auth.row.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id=? AND token_hash<>?").bind(auth.row.id, auth.tokenHash).run();
    return json({ ok: true, message: "Password updated. Other signed-in devices have been signed out." });
  }

  if (method === "POST" && path === "/api/recovery/rotate") {
    const body = await readJson(request, 16 * 1024);
    if (typeof body.currentPassword !== "string") return json({ ok: false, error: "Enter your current password to rotate the recovery code." }, 400);
    const row = await env.DB.prepare("SELECT password_salt,password_hash FROM users WHERE id=?").bind(auth.row.id).first();
    if (!await verifyPassword(body.currentPassword, row.password_salt, row.password_hash)) return json({ ok: false, error: "Your current password was not accepted." }, 401);
    const recoveryCode = await issueRecoveryCode(env, auth.row.id);
    return json({ ok: true, recoveryCode, message: "A new one-time recovery code was created. The previous code is no longer valid." });
  }

  if (method === "GET" && path === "/api/state") {
    const row = await env.DB.prepare("SELECT payload,revision,updated_at FROM account_states WHERE user_id=?").bind(auth.row.id).first();
    if (!row) return json({ ok: true, state: null, revision: 0, updatedAt: 0 });
    let state = null;
    try { state = JSON.parse(row.payload); } catch (e) { return json({ ok: false, error: "The cloud save is unreadable. It has not been changed." }, 500); }
    return json({ ok: true, state, revision: Number(row.revision) || 0, updatedAt: Number(row.updated_at) || 0 });
  }

  if (method === "PUT" && path === "/api/state") {
    const body = await readJson(request, MAX_STATE_BYTES + 4096);
    if (!body || !body.state || typeof body.state !== "object" || Array.isArray(body.state)) return json({ ok: false, error: "A valid Spin Saga save object is required." }, 400);
    const payload = JSON.stringify(body.state);
    if (encoder.encode(payload).byteLength > MAX_STATE_BYTES) return json({ ok: false, error: "This save is too large for the account service." }, 413);
    const expectedRevision = Number(body.expectedRevision);
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) return json({ ok: false, error: "A valid cloud-save revision is required." }, 400);
    const now = Date.now();
    let written;
    if (expectedRevision === 0) {
      // Insert only when no row exists. The uniqueness constraint makes first-save races atomic.
      written = await env.DB.prepare("INSERT INTO account_states (user_id,payload,revision,updated_at) VALUES (?,?,1,?) ON CONFLICT(user_id) DO NOTHING RETURNING revision,updated_at")
        .bind(auth.row.id, payload, now).first();
    } else {
      // The revision check and write happen in one SQLite statement, avoiding a SELECT/UPDATE race.
      written = await env.DB.prepare("UPDATE account_states SET payload=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=? RETURNING revision,updated_at")
        .bind(payload, now, auth.row.id, expectedRevision).first();
    }
    if (!written) {
      const latest = await env.DB.prepare("SELECT payload,revision,updated_at FROM account_states WHERE user_id=?").bind(auth.row.id).first();
      let latestState = null;
      try { latestState = latest ? JSON.parse(latest.payload) : null; } catch (e) {}
      return json({ ok: false, conflict: true, error: "A newer cloud save exists.", state: latestState,
        revision: latest ? Number(latest.revision) || 0 : 0, updatedAt: latest ? Number(latest.updated_at) || 0 : 0 }, 409);
    }
    return json({ ok: true, revision: Number(written.revision) || 1, updatedAt: Number(written.updated_at) || now });
  }

  return json({ ok: false, error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (!origin || !allowedOrigins(env).includes(origin.replace(/\/$/, ""))) {
      return json({ ok: false, error: "This site origin is not allowed. Set ALLOWED_ORIGINS to the exact HTTPS origin hosting Spin Saga." }, 403, { "Cache-Control": "no-store" });
    }
    const cors = corsHeaders(origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!env.DB) return json({ ok: false, error: "D1 binding DB is not configured." }, 503, cors);
    try {
      const response = await route(request, env);
      const headers = new Headers(response.headers);
      Object.entries(cors).forEach(([key, value]) => headers.set(key, value));
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      const status = Number(error && error.status) || 500;
      return json({ ok: false, error: status < 500 ? error.message : "The account service encountered an internal error." }, status, cors);
    }
  }
};
