// Exercise the site's actual persistence and Developer panel against an old save.
const assert = require("node:assert/strict");
const vm = require("node:vm"), fs = require("node:fs");
const Q = require("../quest-loop.js"), ChapterGold = require("../chapter-gold.js");
const page = fs.readFileSync(require.resolve("../index.html"),"utf8");
const part = (a,b) => page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)+a.length));
const keys = ["wii|Super Mario Galaxy","nes|Mega Man 2","snes|Super Mario World"];
const games = keys.map((key,i)=>{
  const [platform,title]=key.split("|");
  return {platform,title,i,value:Q.valuation(key)};
});
const byKey = Object.fromEntries(keys.map((k,i)=>[k,games[i]]));
const old = i=>{
  const q = Q.create(games[i],"Original release");
  delete q.manualEstimate;
  q.payout = Math.round(q.price*1.25);
  q.sessions=[{id:crypto.randomUUID(),seconds:q.openingSeconds+90}];
  return q;
};
const active=old(0), paid=old(1), done=old(2);
const bonus="mark:0:"+keys[0];
const journal={[active.id]:active.price+1,[paid.id]:1,[done.id]:done.price+1+done.payout,[bonus]:200};
const gold={legacy:{...ChapterGold.noSet(),done:true,earned:ChapterGold.noSet().base,revision:0}};
const original={gold,journal,challenge:{k:keys[0],a:5,chapter:3,quest:active},
  log:[{k:keys[1],s:"released",a:3,b:4,chapter:2,quest:paid},
       {k:keys[2],s:"done",a:1,b:2,chapter:1,r:9,quest:done}]};
let raw=JSON.stringify(original);
const S={estimates:{}}, input={valueAsNumber:1};
const box={S,QuestLoop:Q,ChapterGold,byKey,games,keyOf:i=>keys[i],STORE_KEY:"test",storedCore:raw,
  sagaStore:{getItem:()=>raw,setItem:(k,v)=>raw=v},cleanSpinPools:()=>[],cleanPackData:()=>({}),
  rolling:false,devOn:()=>true,devPick:0,$:()=>input,privateSave:null,toast(){},refresh(){},
  renderCard(){},renderChallenge(){},renderLists(){},renderRA(){},questGate:()=>({allowed:true}),
  confirm:()=>true,goldLabel:String};
vm.createContext(box);
vm.runInContext(part("  function persistCore()","  function scope()")+
  part("  function devEstimate(","  function devAdd()")+
  part("  function questBalance()","  // Call once per settled")+
  part("  function redeemChapter(","  // Commit the quest"),box);
box.restore();
const balance=box.questBalance();
assert.equal(balance,ChapterGold.balance(gold)+Object.values(journal).reduce((a,b)=>a+b));
const json=x=>JSON.parse(JSON.stringify(x));
assert.deepEqual(json(S.challenge.quest),active);
assert(box.persistCore());
box.restore();
assert.deepEqual(json(S.log.map(box.challengeOut)),original.log);
assert.deepEqual(json(S.gold),gold);
assert.deepEqual(json(S.journal),journal);
const nodes={};
const picker={games,NAMES:{wii:"Wii"},$:id=>nodes[id]||={}};
vm.runInNewContext(part("  function devSelectGame(","  function devEstimate("),picker);
picker.devSelectGame(0);
assert.equal(picker.devPick,0);
assert.equal(nodes["dev-hours"].value,active.hours);
assert.equal(nodes["dev-estimate-controls"].disabled,false);
assert.match(nodes["dev-picked"].textContent,/Super Mario Galaxy .*Wii/);
picker.devSelectGame(null);
assert.equal(nodes["dev-hours"].value,"");
assert.equal(nodes["dev-estimate-controls"].disabled,true);
const prior=raw;
input.valueAsNumber=NaN;
box.devEstimate(false);
assert.equal(raw,prior);
input.valueAsNumber=1;
box.storedCore=null;
box.devEstimate(false);
assert.equal(S.challenge.quest.hours,active.hours);
assert.equal(games[0].value.hours,active.hours);
box.storedCore=raw;
for (const hours of [1,100,40]) {
  input.valueAsNumber=hours;
  box.devEstimate(false);
  box.restore();
  const q=S.challenge.quest, next=Q.create(games[0],"Original release");
  assert.equal(q.hours,hours);
  assert.equal(q.price,270*hours);
  assert.equal(q.payout,135*hours);
  assert.equal(next.price,q.price);
  assert.equal(Q.units(q),Q.units(active));
  assert.equal(q.id,active.id);
  assert.equal(box.questBalance(),balance);
  assert.deepEqual(json(S.journal),journal);
  assert.deepEqual(json(S.log.map(box.challengeOut)),original.log);
}
box.devEstimate(true);
box.restore();
assert.equal(S.challenge.quest.hours,active.hours);
assert.equal(Q.units(S.challenge.quest),Q.units(active));
assert.deepEqual(json(S.estimates),{});
box.devPick=1;
input.valueAsNumber=5;
box.devEstimate(false);
box.restore();
const offer=Q.redemption(S,S.log[0]);
assert.equal(offer.paid,paid.price);
assert.equal(offer.mastery,Q.quote(5,3).payout);
box.redeemChapter(S.log[0]);
box.restore();
assert.equal(box.questBalance(),balance+offer.mastery+Math.round(0.4*paid.price));
assert.equal(S.log[0].quest.redemption.paid,paid.price);
assert.equal(S.journal[paid.id],1);
assert.equal(Q.redemption(S,S.log[0]),null);
assert.deepEqual(json(S.log[1].quest),done);
assert.deepEqual(json(S.gold),gold);
assert.equal(S.journal[bonus],200);
console.log("Legacy Quest, wallet, chapter history, corrections, rollback and later Redemption passed.");
