const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const Q=require("../quest-loop.js");
const page=fs.readFileSync(require.resolve("../index.html"),"utf8");
const run=(a,b)=>page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)+a.length));
const game={platform:"wii",title:"Super Mario Galaxy"};
const q=Q.create(game,"Wii");
const previous=crypto.randomUUID();
const S={journal:{[previous]:50000},challenge:{i:0,quest:q},log:[]};
let save=true, allowed=true;
const box={S,QuestLoop:Q,games:[game],rolling:null,questGate:()=>({allowed}),confirm:()=>true,
  questBalance:()=>Object.values(S.journal).reduce((a,b)=>a+b,0),goldLabel:String,privateSave:null,
  toast(){},outcomeLabel(){},refresh(){},renderChallenge(){},renderRA(){},renderCard(){},
  renderChallengeSwitch(){},$:()=>({}),familiar:null,persistCore:()=>save};
vm.createContext(box);
vm.runInContext(run("  function redeemChapter(","  // Commit the quest")+run("  function settleBlind(","  function logTime("),box);
Q.addSession(q,"first",80);
S.journal[q.id]=Q.earned(q);
const balance=box.questBalance();
q.lossUnits=5*Q.UNIT;
box.settleBlind("released");
assert.equal(S.log[0].quest.lossUnits,0);
assert.equal(S.log[0].quest.paid,q.price);
assert.equal(box.questBalance(),balance-q.price);
const reload=()=>{
  Object.assign(S,JSON.parse(JSON.stringify(S)));
  S.journal=Q.clean(S.journal);
};
reload();
const bought=S.log[0];
const expected=q.payout+Math.round(.4*q.price);
assert.equal(Q.redemption(S,bought).reward,expected);
allowed=false;box.redeemChapter(bought);assert.equal(S.log[0].s,"released");
allowed=true;save=false;box.redeemChapter(bought);assert.equal(S.log[0],bought);
assert.equal(box.questBalance(),balance-q.price);
save=true;box.redeemChapter(bought);box.redeemChapter(bought);reload();
assert.equal(box.questBalance(),balance-q.price+expected);
assert.equal(S.journal[previous],50000);
assert.equal(S.log[0].s,"done");
assert.equal(Q.settledGold(S.log[0]),20-q.price);
assert.equal(Q.redemption(S,S.log[0]),null);
assert.equal(S.log[0].quest.sessions.length,1);
// If it comes back through the wheel, one replacement payout covers both.
S.log=[bought];delete S.journal["redeem:"+q.game];
const repeat=Q.create(game,"Wii");
S.challenge={i:0,quest:repeat};
assert.equal(Q.redemption(S,bought),null);
Q.addSession(repeat,"next",4);
box.settleBlind("done");reload();
assert.equal(box.questBalance(),balance-q.price+expected+1);
assert.equal(S.log[0].quest.redemption.reward,expected);
assert.equal(Q.redemption(S,S.log[1]),null);
const sample={...q,...Q.quote(40,4),game:"test|example",paid:10800};
const c={quest:sample,i:0,s:"released"};
assert.equal(Q.redemption({log:[c],journal:{[q.id]:Q.earned(sample)-10800}},c).reward,9720);
console.log("Redemption, redraw, save failure, duplicate claims, history and reload passed.");
