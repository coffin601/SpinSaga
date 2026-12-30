const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const P=require("../poker.js");
const Q=require("../quest-loop.js");

const counts=Array(6).fill(0);
for(let a=0;a<50;a++) for(let b=a+1;b<51;b++) for(let c=b+1;c<52;c++){
  const hand=P.rank([a,b,c]);
  counts[hand.type]++;
  assert.equal(hand.value,P.rank([c,a,b]).value);
}
// High card, pair, flush, straight, trips, straight flush.
assert.deepEqual(counts,[16440,3744,1096,720,52,48]);

const cards=s=>s.split(" ").map(x=>{
  const r="A23456789TJQK".indexOf(x[0]), suit="shdc".indexOf(x[1]);
  assert(r>=0 && suit>=0);
  return suit*13+r;
});
function hand(p,d,ante=10,side=0) {
  const a=cards(p),b=cards(d);
  const raw={id:crypto.randomUUID(),ante,side,cards:a.flatMap((x,i)=>[x,b[i]])};
  return P.replay(P.pending(raw,{}));
}
const play=(a,b,side=0)=>P.advance(hand(a,b,10,side),"play",5000);
assert.equal(P.rank(cards("Jh 8c 2d")).qualifies,false);
assert.equal(P.rank(cards("Qh 8c 2d")).qualifies,true);
assert.equal(P.rank(cards("2h 2c 3d")).qualifies,true);
assert.equal(P.rank(cards("Ks Ac 2d")).type,0);
assert.equal(play("9h 5c 2s","Js 8c 2d").net,10); // Play returned
assert.equal(play("9h 5c 2s","Qs 8c 2d").net,-20);
assert.equal(play("Ah 9c 7d","Ac 9s 6d").net,20);
assert.equal(play("Ah 9c 7d","Ac 9s 7h").net,0);
assert.equal(play("3c 3s 4d","2s 2d Ah",2).net,22);
assert.equal(play("2s 2d 3c","2c 2h Ah",2).net,-18); // pair kicker
assert.equal(play("Ac 3c 5c","Qd 8h 4s",2).net,26);
assert.equal(play("Ac 3d 2c","Qh 8h 4h",2).net,42);
assert.equal(play("Ac 3d 2c","4h 2h 3s",2).net,2); // low straight loses, both bonuses paid
assert.equal(play("3c 3d 3s","Ad Kh Qh",2).net,120);
assert.equal(play("Qc Kc Ac","3d 3h 3s",2).net,150);
assert.equal(play("Qc Kc Ac","Qd Kd Ad",2).net,130);
assert.equal(play("Qc Kc Ac","Js 8s 6d",2).net,140);
assert.equal(play("As 5d 3h","Js 8s 6d",2).net,8);

for(const [a,b,f] of [[0,1,100],[1,-1,100],[1,.5,100],[1.5,0,100],[1,0,1],[8,5,20],[NaN,0,10],[1e15,0,3e15]]) {
  assert.equal(P.deal(a,b,f),null);
}
for(let i=0;i<1000;i++){
  const r=P.deal(1,2,4);
  assert.equal(new Set([...r.player,...r.dealer]).size,6);
  const restored=P.pending(JSON.parse(JSON.stringify({...r.record,stake:0})),{});
  assert.deepEqual(P.replay(restored),r);
  assert.equal(restored.stake,4);
  assert.equal(P.advance(r,"hit",50),null);
  assert.equal(P.advance(r,"play",3),null);
  const fold=P.advance(r,"fold",4);
  assert.equal(fold.net,-3);
  assert.equal(P.advance(fold,"play",9),null);
}
const p=hand("As 2s 3s","Ad 6c 9h",10,2).record;
for (const cards of [[0,0,1,2,3,4],[0,1,2,3,4,52],[0,1,2,3,4],["0",1,2,3,4,5]]) {
  assert.equal(P.pending({...p,cards},{}),null);
}

// Exercise the real reservation and settlement transaction in a disposable wallet.
const page=fs.readFileSync(require.resolve("../index.html"),"utf8");
const S={journal:{[crypto.randomUUID()]:100},gold:{},challenge:{quest:{lossUnits:0}},blackjack:{stake:10},poker:null};
let ok=false;
const box={S,rolling:false,privateSave:null,renderCasinoBalance(){},renderChallenge(){},
  QuestLoop:Q,ChapterGold:require("../chapter-gold.js"),persistCore:()=>ok,
  Poker:{...P,deal:(ante,side,funds)=>P.validBet(ante,side,funds)?P.replay({...p,id:crypto.randomUUID(),ante,side}):null}};
vm.runInNewContext(page.slice(page.indexOf("  function questBalance()"),page.indexOf("  function questTimer(")),box);
assert.equal(box.playPoker("deal",10,2),null);
assert.equal(box.questBalance(),90);
ok=true;
assert.equal(box.playPoker("deal",45,1),null);
assert(box.playPoker("deal",10,2));
assert.equal(box.questBalance(),68);
const saved=S.poker;
assert.equal(Q.casinoStats(S).total.rounds,0);
S.poker=P.pending(JSON.parse(JSON.stringify(saved)),S.journal);
assert.equal(box.playPoker("deal",1,0),null);
ok=false;
assert.equal(box.playPoker("play"),null);
assert.equal(box.questBalance(),68);
assert.equal(Q.casinoStats(S).total.rounds,0);
assert.equal(Object.keys(S.journal).length,1);
ok=true;
assert.equal(box.playPoker("fold").net,-12);
assert.equal(Q.casinoStats(S).poker.wagered,12);
assert.equal(box.questBalance(),78);
assert.equal(S.challenge.quest.lossUnits,12*Q.UNIT);
assert.equal(P.pending(saved,S.journal),null);
assert.equal(box.playPoker("play"),null);
assert(box.playPoker("deal",10,2));
assert.equal(box.playPoker("play").net,150);
assert.deepEqual(Q.casinoStats(S).poker,
  {rounds:2,wagered:34,net:138,best:150,wins:1,losses:1,ties:0});
assert.equal(box.questBalance(),228);
assert.equal(S.challenge.quest.lossUnits,0);
assert.equal(S.blackjack.stake,10);
assert.equal(S.poker,null);
assert.equal(Object.keys(S.journal).length,3);
// Persist and reopen the exact hand through the same path as a page reload.
const start=page.indexOf("  function persistCore()");
let stored=JSON.stringify({journal:{[crypto.randomUUID()]:100},poker:{...p,stake:1}});
const state={estimates:{}};
const reload={S:state,Poker:P,QuestLoop:Q,ChapterGold:box.ChapterGold,
  storedCore:stored,STORE_KEY:"demo",NAMES:{},byKey:{},games:[],keyOf:String,
  sagaStore:{getItem:()=>stored,setItem:(key,v)=>stored=v},cleanSpinPools:()=>[],cleanPackData:()=>({})};
vm.runInNewContext(page.slice(start,page.indexOf("  function scope()",start)),reload);
reload.restore();
assert.equal(state.poker.stake,22);
assert(reload.persistCore());
state.poker=null;
reload.restore();
assert.deepEqual(Array.from(state.poker.cards),p.cards);
assert.equal(state.poker.id,p.id);
assert.equal(state.poker.stake,22);
const worker=fs.readFileSync(require.resolve("../sw.js"),"utf8");
for (const src of ["casino-dealers.jpg","poker.js","blackjack-dealer.js","blackjack-table.js","blackjack.css"]) {
  const url=page.match(new RegExp('(?:src|href)="('+src+'[^"]*)"'))[1];
  assert(worker.includes('"'+url+'"'),"Missing offline asset "+src);
}
console.log("Poker passed all 22,100 hand ranks, 1,000 deals, pay tables, save recovery and joint wallet tests.");
