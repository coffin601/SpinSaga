// Ranks use the chapter's original standard value, never an amount paid or remaining.
const ChapterRanks = (() => {
  const tiers = [
    [0,     "F",   "Trivial"],
    [500,   "E",   "Common"],
    [1000,  "D",   "Uncommon"],
    [2000,  "C",   "Rare"],
    [4000,  "B",   "Epic"],
    [7500,  "A",   "Legendary"],
    [15000, "S",   "Mythic"],
    [25000, "SS",  "Divine"],
    [40000, "SSS", "Transcendent"]
  ];

  function tier(standardGold) {
    if (!Number.isSafeInteger(standardGold) || standardGold < 0) return null;
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (standardGold >= tiers[i][0]) return tiers[i];
    }
  }

  function rank(standardGold) {
    return tier(standardGold)?.[1] ?? null;
  }

  function badge(standardGold, compact = false) {
    const item = tier(standardGold);
    const [,code,name] = item || [null, "?", "Unranked"];
    const description = item ? "Chapter rank " + code + " · " + name : "Unranked · Standard Gold unavailable";
    return '<span class="chapter-rank" role="img" data-tier="' + code + '" aria-label="' +
      description + '" title="' + description + '"><span class="chapter-rank-mark">' + (item ? '<i class="rank-crest" aria-hidden="true"></i>' : "") + (item ? '<img class="rank-letter" src="icons/letter-' + code + '.webp" alt="' + code + '">' : code) + '</span>' +
      (compact ? "" : name) + '</span>';
  }

  function guide(open = false) {
    const fmt = n => n.toLocaleString("en-US");
    const rows = tiers.map(([min], index) => {
      const next = tiers[index + 1];
      const range = fmt(min) + (next ? "–" + fmt(next[0] - 1) : "+");
      return '<div><dt>' + badge(min) + '</dt><dd>' + range + '</dd></div>';
    }).join("");
    return '<details class="backup ch-details chapter-rank-guide"' + (open ? ' open' : '') +
      '><summary>Chapter ranks</summary><p class="list-note">Each rank reflects the chapter’s standard Gold value before bonuses. ' +
      'Once you accept a ranked chapter, its rank stays the same. Chapters without a standard value are unranked.</p>' +
      '<dl aria-label="Standard Gold by rank">' + rows + '</dl></details>';
  }

  return Object.freeze({rank, badge, guide, codes: Object.freeze(tiers.map(t=>t[1]))});
})();
if (typeof module !== "undefined") module.exports = ChapterRanks;
