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
  [0,0,10,10,30,30,60,60]);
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
assert.match(box.sessionPreview(S.challenge.quest,3600,Q.daily(S,3600000,now)),/60 daily bonus/);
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
assert.equal(box.questBalance(),960);
assert.equal(Q.daily(S,0,now).earned,60);
box.logTime(60,"more");
assert.equal(box.questBalance(),975);
assert.equal(Q.daily(S,0,next).progress,0);
now=next;
box.logTime(3600,"tomorrow");
assert.equal(box.questBalance(),1940);
assert.equal(Object.keys(S.journal).filter(k=>k.startsWith("daily:")).length,6);
assert.equal(Q.daily(S,0,next).earned,65);
assert.equal(Object.keys(Q.clean({"daily:2026-02-30:15":10,"daily:2026-01-01:60":500,"daily:2026-01-01:45":60})).length,0);
// A completed hour counts across chapters and reloads. A partial day breaks the chain.
const noon=(d,m=2)=>new Date(2026,m,d,12).getTime();
function runDay(d,seconds=3600){
  now=noon(d);
  const start=box.questBalance();
  const preview=Q.daily(S,seconds*1000,now);
  box.logTime(seconds,"session-"+d);
  assert.equal(box.questBalance()-start,seconds/4+preview.bonus);
  S.journal=Q.clean(JSON.parse(JSON.stringify(S.journal)));
  return Q.daily(S,0,now);
}
for (let i=0;i<10;i++){
  S.log.push(S.challenge);
  S.challenge=chapter();
  const g=runDay(5+i);
  assert.equal(g.streak,i+1);
  assert(g.complete);
  assert.equal(g.earned,60+5*Math.min(6,i));
  assert.equal(g.total,g.earned);
  assert.equal(g.tomorrow,60+5*Math.min(6,i+1));
  assert.equal(Q.daily(S,3600000,now).bonus,0);
}
const partial=runDay(15,1800);
assert.equal(partial.streak,10);
assert.equal(partial.earned,30);
assert.equal(partial.complete,false);
assert.equal(runDay(16).earned,60);
assert.equal(runDay(18).streak,1);
// The old 90 Gold award survives the migration, including the previous full-hour day.
S.journal=Q.clean({"daily:2026-10-31:15":10,"daily:2026-10-31:30":20,"daily:2026-10-31:60":60,
  "daily:2026-10-29:60":31,"daily:2026-10-30:60":25,"daily:2026-10-28:60":"35"});
assert.equal(Object.keys(S.journal).length,3);
assert.equal(Q.daily(S,3600000,noon(31,9)).earned,90);
assert.equal(Q.daily(S,3600000,noon(31,9)).bonus,0);
assert.equal(Q.daily(S,3600000,noon(1,10)).bonus,65);
S.journal["daily:2026-11-01:60"]=35;
assert.equal(Q.daily(S,3600000,noon(2,10)).bonus,70);

// During recovery, a daily award can close the gap. Log the same hour in
// different ways and compare the real UI preview, actual balance and loss pool.
function recovering(loss,parts,prior=0) {
  Object.assign(S,state());
  now=noon(12);
  for(let i=1;i<=prior;i++) S.journal["daily:"+Q.localDay(noon(12-i))+":60"]=60;
  const q=S.challenge.quest;
  Q.addSession(q,"opening",q.openingSeconds,0,noon(1));
  q.lossUnits=loss*Q.UNIT;
  S.journal[q.id]=q.price;
  S.journal["round:test"]=-loss-prior*60;
  const start=box.questBalance();
  parts.forEach((duration,i)=>{
    const current=S.challenge.quest, before=box.questBalance();
    const goal=Q.daily(S,Math.round(duration*1000),now);
    const label=box.sessionPreview(current,duration,goal);
    const play=Number(label.match(/^\+(\d+) Gold/)[1]);
    box.logTime(duration,"part-"+i);
    assert.equal(box.questBalance()-before,play+goal.bonus);
  });
  return [box.questBalance()-start,S.challenge.quest.lossUnits,Q.daily(S,0,now).earned];
}
for(const prior of [0,6]) {
  const reward=prior?90:60;
  assert.deepEqual(recovering(300,[3600],prior),[276+reward,30*Q.UNIT,reward]);
  for(const loss of [0,1,74.5,85,90,100,180,250.5,270,300,330,390,500]){
    const one=recovering(loss,[3600],prior);
    for(const parts of [[1800,1800],[900,900,900,900],[899.999,0.002,899.999,1799.999,0.001]])
      assert.deepEqual(recovering(loss,parts,prior),one);
    assert.deepEqual(recovering(loss,[7200],prior),recovering(loss,[900,900,1800,3600],prior));
  }
}
for(const file of ["quest-loop.js","quest-loop.css"]){
  const url=page.match(new RegExp('(?:src|href)="('+file+'[^"]*)"'))[1];
  assert(worker.includes('"'+url+'"'));
}
console.log("Daily streaks, recovery splits, midnight, cumulative play, maximum, duplicate protection and rollback passed.");
