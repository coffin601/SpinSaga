# Spin Saga V1.2.0 — Preview Revision 12: Accounts and Profiles

**Status:** Preview — not finalized
**Date:** 2026-12-17
**Baseline:** Official V1.1.0
**Previous candidate:** V1.2.0 Preview Revision 11 (Challenge Badge Packs; retained in this revision).

## Feature overview

Revision 12 adds the first real Spin Saga username/password account system and player-profile area. The static front end is backed by a separate Cloudflare Worker and D1 database; credentials are not stored in the page or browser save.

### Accounts and recovery

- Added a dedicated Profile tab with account registration, sign-in, password recovery, account security controls, and profile management.
- Accounts use a unique, case-insensitive username (3–20 letters, numbers, or underscores) and password/passphrase (10–128 characters). No email address or GitHub account is required.
- Passwords are derived on the Worker using PBKDF2-HMAC-SHA-256 with 600,000 iterations and a unique random salt. D1 stores the salt and derived hash, never the plaintext password. Unknown-username login checks perform a dummy derivation to reduce timing-based account enumeration.
- Registration creates a high-entropy one-time recovery code, displayed only once. D1 stores only its hash. Successful recovery invalidates the old code, rotates a replacement, and revokes existing sessions.
- Users can change their password using the current password, or rotate their recovery code using the current password.
- Owner recovery uses `OWNER_RECOVERY_KEY` stored as a Cloudflare Worker Secret. It sets a new temporary password, creates a replacement recovery code, and revokes existing sessions. The owner cannot retrieve, view, or learn the user's prior password.
- Sessions are random revocable bearer tokens with a 30-day expiry. D1 stores only SHA-256 token hashes. Session metadata and the token are excluded from exported backups and synced save payloads.
- Worker-side rate limits cover repeated login attempts, account creation, recovery, and owner recovery. Throttle entries older than 24 hours are pruned.

### Player profiles

- Added a private-by-default profile with editable display name and short bio.
- Profile owners may explicitly switch visibility to Public. Private profiles are not returned by public lookup.
- Public lookup by username reveals only the display name, username, bio, and up to three equipped Challenge badges. The account's cloud save and private account information remain behind authentication.
- Equipped badges come from the existing Badge Cabinet and remain capped at three.

### Private cloud saves and compatibility

- Added `account-worker/` containing the independent Cloudflare Worker, D1 schema, Wrangler configuration, and deployment guide. This is separate from the SteamGridDB artwork Worker.
- New account cloud saves are stored in D1. The front end uses the existing three-way merge strategy and retains local restore points before applying remote data.
- D1 writes now use single-statement conditional `INSERT ... RETURNING` / `UPDATE ... WHERE revision ... RETURNING` operations. This avoids concurrent requests both passing a read-then-write revision check.
- Recovery-code consumption also uses a conditional update keyed to the previously stored hash, so two concurrent requests cannot both consume the same one-time code.
- Added a manual “Sync cloud save now” action on the Profile page.
- Legacy GitHub Gist sync remains under More → Legacy GitHub Gist sync for existing V1.1.0 users. It is not required for new Spin Saga accounts. Existing Gist data is not fetched automatically by new-account registration; users switching from legacy sync should complete a Gist sync on the current device first.
- The existing RetroAchievements API credentials remain separate from the new Spin Saga password. The SteamGridDB API key remains in the artwork Worker Secret.
- All V1.1.0 features and all Revision 11 Challenge Badge Pack functionality remain in this candidate.

## Setup requirement

The account backend is not deployed by the ZIP. The GitHub Pages site at `https://coffin601.github.io/SpinSaga/` now uses the deployed account Worker at `https://spin-saga-accounts.clayaidyn601.workers.dev`; its D1 database is initialized and its allowed origin is `https://coffin601.github.io`. The frontend defaults to that Worker URL. `OWNER_RECOVERY_KEY` is stored as a Cloudflare Worker Secret and is not included in this repository. For a different deployment, follow `account-worker/SETUP.txt` and configure a separate Worker and database.

Do not commit the owner key or D1 contents. The owner key is not included in the package or front-end source.

## Validation performed

- Executable inline JavaScript syntax checked with Node.
- Account Worker and service-worker syntax checked with Node.
- D1 schema executed with SQLite and required tables/indexes verified.
- Account Worker route tests passed against a local SQLite-backed D1 mock, including sign-up/login, profile privacy and editing, password recovery, owner reset, session revocation, and cloud-save conflict handling.
- Concurrent recovery and cloud-save tests confirmed atomic one-time code consumption and revision-checked write behavior.
- Embedded catalog parsed as JSON; 19,194 game entries across 17 systems confirmed.
- Profile/account markup, navigation targets, and action-handler wiring inspected statically; browser rendering and interaction were not verified.
- ZIP integrity checked after assembly.

## Not verified

No live Cloudflare Worker deployment, live D1 database, real user registration/login/recovery, owner reset, cross-device synchronization, GitHub Pages deployment, physical device, installed-PWA/offline update, or real RetroAchievements session is claimed. The account backend must be deployed before using this feature with real accounts.

**This is V1.2.0 Preview Revision 12 only. It is not finalized and must not replace official V1.1.0 unless the user explicitly says Finalize.**
