/* One reward per catalog game. Quest history may be deleted or replayed,
   so the wallet is independent and the balance is derived, never incremented. */
const ChapterGold = (() => {
  'use strict';
  const validKey = key => typeof key === 'string' && key.length <= 1024 &&
    key.length > 0 && !Object.hasOwn(Object.prototype, key) && key !== 'prototype';
  const count = value => {
    if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
    return Number.isSafeInteger(value) && value >= 0 ? value : null;
  };
  function price(points, retro, players, masters, setId) {
    const ratio = points && retro ? retro / points : 0;
    const difficulty = ratio >= 12 ? 250 : ratio >= 8 ? 200 : ratio >= 5 ? 175 :
      ratio >= 3 ? 150 : ratio >= 2 ? 125 : ratio >= 1.5 ? 110 : 100;
    // A missing player or mastery count must not look like a 0% mastery rate.
    // The normal progress endpoint supplies no global mastery count.
    const rate = players >= 100 && masters !== null && masters <= players
      ? 100 * masters / players : null;
    const mastery = rate === null || rate >= 50 ? 100 : rate >= 30 ? 105 :
      rate >= 20 ? 110 : rate >= 10 ? 115 : rate >= 5 ? 120 : rate >= 2 ? 130 :
      rate >= 1 ? 140 : 150;
    const base = 25 * Math.round((250 + 5 * points) * difficulty * mastery / 250000);
    return {base, points, retro, difficulty: difficulty / 100, mastery: mastery / 100,
      players: rate === null ? null : players, masters: rate === null ? null : masters, setId};
  }
  function noSet() { return price(0, null, null, null, 0); }
  function quote(st) {
    if (st?.s !== 'ok' || !Array.isArray(st.list) || !st.list.length) return null;
    let points = 0, retro = 0;
    for (const x of st.list) {
      const p = count(x?.Points), r = count(x?.TrueRatio);
      if (p === null || p > 100) return null;
      points += p;
      retro = retro === null || r === null ? null : retro + r;
    }
    if (!points || points > 1e6) return null;
    return price(points, count(retro), count(st.players), count(st.masters), count(st.id));
  }

  // 25% by hardcore point weight, 5% at each quarter by achievement count.
  // Round down combined progress once. All remainders are paid on completion.
  function progress(base, st, totalPoints) {
    let unlocked = 0, points = 0;
    for (const x of st.list) {
      if (!x.DateEarnedHardcore) continue;
      unlocked++;
      points += Number(x.Points);
    }
    const milestones = Math.min(3, Math.floor(4 * unlocked / st.list.length));
    return Math.floor(base * (5 * points + milestones * totalPoints) / (20 * totalPoints));
  }
  function get(wallet, key) {
    return wallet && Object.hasOwn(wallet, key) ? wallet[key] : null;
  }
  function update(wallet, key, chapter, st, confirmedNoSet = false) {
    const old = get(wallet, key);
    const unchanged = {changed: false, delta: 0, record: old};
    if (!validKey(key) || !chapter || chapter.practice || old?.done ||
        (chapter.s && chapter.s !== 'done')) return unchanged;
    const done = chapter.s === 'done';
    const q = quote(st) || (confirmedNoSet && (!st || st.s === 'none') ? noSet() : null);
    if (!q) return unchanged;
    // A manually corrected RA link replaces provisional credit for the wrong
    // game. Changes in rarity or set size under the same ID never reprice it.
    const relink = !!old && old.setId !== q.setId;
    const locked = old && !relink ? old : q;
    const previous = old?.earned || 0;
    const earned = done ? locked.base : Math.max(relink ? 0 : previous,
      q.points ? progress(locked.base, st, q.points) : 0);
    if (old && !relink && !done && earned === previous) return unchanged;
    const revision = (old?.revision || 0) + (relink ? 1 : 0);
    const record = {...locked, earned, done, revision};
    wallet[key] = record;
    return {changed: true, delta: earned - previous, record};
  }
  function balance(wallet) {
    return Object.values(wallet || {}).reduce((sum, row) => sum + row.earned, 0);
  }
  function clean(raw) {
    const wallet = Object.create(null);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return wallet;
    for (const key of Object.keys(raw).sort()) {
      const r = raw[key];
      if (!validKey(key) || !r || typeof r !== 'object') continue;
      const points = count(r.points), earned = count(r.earned), revision = count(r.revision);
      if (points === null || points > 1e6 || earned === null || revision === null ||
          typeof r.done !== 'boolean') continue;
      const q = points ? price(points, count(r.retro), count(r.players), count(r.masters),
        count(r.setId)) : noSet();
      if (r.base !== q.base || (r.done ? earned !== q.base : earned > Math.floor(q.base * 0.4))) continue;
      wallet[key] = {...q, earned, done: r.done, revision};
    }
    return wallet;
  }
  function merge(left, right) {
    const wallet = clean(left);
    // Deterministic conflict order. Never add two snapshots of one reward.
    for (const [k, row] of Object.entries(clean(right))) {
      const old = wallet[k];
      if (!old) { wallet[k] = row; continue; }
      const order = Number(row.done) - Number(old.done) || row.revision - old.revision ||
        row.earned - old.earned || (JSON.stringify(row) > JSON.stringify(old) ? 1 : -1);
      if (order > 0) wallet[k] = row;
    }
    return wallet;
  }
  return {quote, noSet, get, update, balance, clean, merge};
})();
if (typeof module !== 'undefined') module.exports = ChapterGold;
