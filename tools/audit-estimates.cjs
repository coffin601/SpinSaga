// Run with --rows for a JSON Lines review queue, or --title "Home Alone".
const {games} = require("../release-data.js");
const Q = require("../quest-loop.js");
const rows = Object.entries(games);
const byId = new Map();
for (const [key,[,id]] of rows) {
  if (!id) continue;
  const group = byId.get(id) || new Map();
  const platform = key.split("|")[0];
  group.set(platform,(group.get(platform)||0)+1);
  byId.set(id,group);
}
const queue = rows.map(([key,[hours,id,samples,year,basis,match]])=>{
  const group = byId.get(id), risks = [];
  if (!Number.isFinite(hours) || hours<=0) throw Error("Invalid time for "+key);
  if (group?.size>1) risks.push("crossPlatform");
  if (group?.get(key.split("|")[0])>1) risks.push("sameSystemReuse");
  if (basis!=="completionist") risks.push("inferred");
  else if (samples<5) risks.push("smallSample");
  if (hours<0.25 || hours>250) risks.push("extremeTime");
  if (match==="edition" || match==="spelling") risks.push("checkTitle");
  const v = Q.valuation(key);
  return {key,id,year,basis,samples,hours,risks,reviewed:v.basis==="reviewed",effectiveHours:v.hours};
});
const sharedIds = [...byId.values()].filter(g=>g.size>1).length;
const flags = {};
for (const row of queue) for (const flag of row.risks) flags[flag]=(flags[flag]||0)+1;
const summary = {releases:rows.length,sharedIds,flags,flagged:queue.filter(r=>r.risks.length).length,
  reportedShared:queue.filter(r=>r.basis==="completionist" && r.risks.includes("crossPlatform")).length};
if (require.main===module) {
  const title = process.argv.indexOf("--title");
  if (title>0 || process.argv.includes("--rows")) {
    for (const row of queue) {
      if (title>0 ? !row.key.endsWith("|"+process.argv[title+1]) : !row.risks.length) continue;
      console.log(JSON.stringify(row));
    }
  } else console.log(JSON.stringify(summary,null,2));
}
module.exports={summary,queue};
