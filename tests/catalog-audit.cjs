const assert = require("node:assert/strict");
const Q = require("../quest-loop.js");
const ranks = require("../chapter-ranks.js");
const {queue,summary} = require("../tools/audit-estimates.cjs");
assert.equal(summary.releases,18646);
for (const r of queue) {
  const v=Q.valuation(r.key);
  if (!r.reviewed) {
    assert.equal(v.shared,r.risks.includes("crossPlatform"),r.key);
    assert.equal(v.hours,r.hours);
  }
}
const group=queue.filter(r=>r.id===4492);
assert.equal(group.length,4);
for (const r of group) {
  assert.equal(r.hours,2.26);
  assert(r.risks.includes("crossPlatform"));
  if (r.key!=="nes|Home Alone") assert.equal(r.effectiveHours,2.26);
}
const key="nes|Home Alone";
const minutes=(early,mid,late,extra)=>early*5+mid*10+late*17+20+extra;
const v=Q.valuation(key);
assert.equal(v.hours,minutes(12,10,10,40)/60);
assert.equal(minutes(6,5,5,0),185);
assert.equal(minutes(18,15,15,80),595);
assert.equal(v.review.confidence,"low");
assert.equal(Q.valuation(key,{[key]:3}).basis,"manual");
assert.equal(Q.valuation(key,{[key]:3}).hours,3);
const old={...Q.create({platform:"nes",title:"Home Alone"},"NES"),...Q.quote(2.26,3)};
old.sessions=[{seconds:3600}];
const updated=Q.reprice(old,v);
assert.equal(updated.price,1608);
assert.equal(updated.payout,804);
assert.equal(ranks.rank(old.payout),"F");
assert.equal(ranks.rank(updated.payout),"E");
assert.equal(Q.units(old),Q.units(updated));
assert.equal(Q.earned(updated),Q.earned(old));
assert(Q.addSession(updated,"more",4));
assert.equal(Q.earned(updated),Q.earned(old)+1);
console.log("Audited all time sources, confirmed isolated NES revaluation and carried earnings.");
