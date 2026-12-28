const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const Q=require("../quest-loop.js");
const read=file=>fs.readFileSync(require.resolve("../"+file),"utf8");
const page=read("index.html"),worker=read("sw.js");
const chapter=()=>({quest:{id:crypto.randomUUID(),sessions:[],...Q.quote(40,4)}});
const state=()=>({challenge:chapter(),journal:{},log:[],trash:[]});
const S=state(),day=new Date(2026,11,31,23,59,59).getTime(),next=day+1000;
assert.equal(Q.localDay(day),"2026-12-31");
assert.equal(Q.localDay(next),"2027-01-01");
assert.deepEqual([0,899999,900000,1799999,1800000,3599999,3600000,7200000].map(ms=>Q.daily(S,ms,day).bonus),
  [0,0,10,10,30,30,90,90]);
assert.deepEqual(S.journal,{});
assert.equal(Q.daily({...S,challenge:null},3600000).bonus,0);
assert.equal(Q.daily({...S,challenge:{...S.challenge,practice:true}},3600000).bonus,0);
assert.equal(Q.dailyTotal,90);
function part(a,b){const from=page.indexOf(a),end=page.indexOf(b,from);assert(from>=0 && end>from);return page.slice(from,end)}
let saved=true,now=day,notice="";
const box={S,QuestLoop:Q,goldLabel:n=>n+' Gold',Date:{now:()=>now},rolling:false,privateSave:null,structuredClone,
  persistCore:()=>saved,questBalance:()=>Object.values(S.journal).reduce((s,n)=>s+n,0),
  toast:t=>notice=t,renderChallenge(){},$:()=>null,questDrawers:new Set(),hub:{querySelector:()=>null}};
vm.runInNewContext(part("  function updateQuest(","  function settleBlind(")+
  part("  function logTime(","  const hub=")+part("  function sessionPreview(","  function dailyPanel("),box);
// Timer drafts, pauses and previews cannot credit the wallet.
box.updateQuest(q=>{q.timer={id:"timer",ms:3600000,start:0,review:true}});
assert.equal(box.questBalance(),0);
assert.match(box.sessionPreview(S.challenge.quest,3600,Q.daily(S,3600000,now)),/90 daily bonus/);
assert.equal(box.questBalance(),0);
saved=false;
box.logTime(3600,"timer");
assert(S.challenge.quest.timer.review);
assert.equal(S.challenge.quest.sessions.length,0);
assert.equal(box.questBalance(),0);
saved=true;
box.logTime(900,"timer");
assert.equal(box.questBalance(),235);
assert.match(notice,/10 Gold daily bonus/);
assert.equal(S.challenge.quest.timer,null);
box.logTime(900,"timer");
assert.equal(box.questBalance(),235);
S.log.push(S.challenge);
S.challenge=chapter();
box.logTime(900,"manual");
assert.equal(box.questBalance(),480);
assert.equal(Q.daily(S,0,now).earned,30);
S.trash.push(S.log.pop());
S.journal=Q.clean(JSON.parse(JSON.stringify(S.journal)));
box.logTime(1800,"finish");
assert.equal(box.questBalance(),990);
assert.equal(Q.daily(S,0,now).earned,90);
box.logTime(60,"more");
assert.equal(box.questBalance(),1005);
assert.equal(Q.daily(S,0,next).progress,0);
now=next;
box.logTime(3600,"tomorrow");
assert.equal(box.questBalance(),1995);
assert.equal(Object.keys(S.journal).filter(k=>k.startsWith("daily:")).length,6);
assert.equal(Q.daily(S,0,next).earned,90);
assert.equal(Object.keys(Q.clean({"daily:2026-02-30:15":10,"daily:2026-01-01:60":500,"daily:2026-01-01:45":60})).length,0);
for(const file of ["quest-loop.js","quest-loop.css"]){
  const url=page.match(new RegExp('(?:src|href)="('+file+'[^"]*)"'))[1];
  assert(worker.includes('"'+url+'"'));
}
console.log("Daily milestones, midnight, cumulative play, maximum, duplicate protection and rollback passed.");
