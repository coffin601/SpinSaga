// Run from either site copy with node tests/library.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const Q = require("../quest-loop.js");
const ranks = require("../chapter-ranks.js");
const {games,excluded} = require("../release-data.js");
const page = read("index.html"), worker = read("sw.js");
const rows = JSON.parse(page.match(/<script id="catalog"[^>]*>(.+?)<\/script>/)[1]);
const ids = rows.map(([title,system])=>system+"|"+title);
assert.equal(ids.length,new Set(ids).size);
assert.equal(ids.length,Object.keys(games).length+Object.keys(excluded).length);
const counts={}, tiers=new Set();
for (const id of ids) {
  const val=Q.valuation(id);
  if (excluded[id]) {
    assert.equal(val,null,id);
    assert(!Q.eligible(id,"Original release"));
    continue;
  }
  assert(val && val.hours>0 && Number.isFinite(val.hours),id);
  assert(["exact","regional","esrb"].includes(games[id][7]),id);
  const {basis,payout,difficulty}=val;
  counts[basis]=(counts[basis]||0)+1;
  if(basis==="reviewed"){
    assert(val.review?.note && val.review.confidence && !val.id && !val.samples,id);
  } else if(basis==="completionist"){
    assert(val.id && val.samples>0 && [25,26].includes(val.year),id);
  } else {
    assert(["extras","story","median"].includes(basis) && val.samples===0 && val.cohort,id);
  }
  assert(Number.isSafeInteger(payout) && payout>0,id);
  assert.equal(payout,Q.quote(val.hours,difficulty).payout,id);
  const expected=Math.max(1,Math.floor(Math.round(val.hours*1000)*(8+difficulty)*9/400));
  assert.equal(Q.quote(val.hours,difficulty).price,expected,id);
  assert.equal(payout,Math.round(expected/2),id);
  tiers.add(ranks.rank(payout));
  if(val.provisional) assert.equal(difficulty,3);
  assert.equal(Q.eligible(id,"Original release"),true,id);
  const [platform,title]=id.split(/\|(.+)/);
  const quest=Q.create({platform,title},"Original release");
  assert.equal(quest.game,id);
  for (const field of ["marks","collected","goals","checks","achievements"]) assert(!(field in quest),id);
  assert(Q.valid(quest),id);
  assert.equal(quest.payout,payout,id);
  assert.equal(quest.hours,val.hours,id);
}
assert.doesNotMatch(page,/Quest ready|data-goal|milestone|manual checklist/i);
assert.equal(Q.ratings.size,21);
assert.equal(Q.valuation("snes|Game Genie"),null);
assert.equal(Q.valuation("psp|Firmware 3.73"),null);
assert.equal(Q.valuation("snes|Controller Test Cassette"),null);
assert.equal(Q.valuation("ds|Pokémon: Diamond Version").id,7148);
assert.equal(Q.valuation("game-boy-advance|Castlevania").id,1578);
assert.equal(Q.valuation("game-boy-advance|Classic NES Series: Castlevania").id,1568);
assert.equal(Q.valuation("wii|Super Mario Galaxy").id,9377);
const oldQuest={...Q.create({platform:"gamecube",title:"Super Mario Sunshine"},"Original release"),...Q.quote(23,4),payout:7763};
assert(Q.valid(JSON.parse(JSON.stringify(oldQuest))));
assert.equal(oldQuest.payout,7763);
assert.deepEqual(tiers,new Set(ranks.codes));
for(const tier of tiers){
  const asset="icons/letter-"+tier+".webp";
  assert.equal(read(asset).slice(8,12),"WEBP");
  assert(worker.includes('"'+asset+'"'));
  const row=Object.keys(games).find(k=>ranks.rank(Q.valuation(k).payout)===tier);
  assert(ranks.badge(Q.valuation(row).payout).includes(asset));
}
for(const match of page.matchAll(/(?:src|href)="((?:release-data|quest-loop|chapter-ranks|library)\.(?:js|css)\?[^"]+)"/g))
  assert(worker.includes('"'+match[1]+'"'),match[1]);
for(const m of page.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi))
  if(!/src=|application\/json/.test(m[1]))new vm.Script(m[2]);
new vm.Script(worker);
console.log("Verified catalog partition, all payouts, rank textures and offline references",counts);
