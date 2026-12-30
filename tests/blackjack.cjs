const assert=require("node:assert/strict"), vm=require("node:vm"), fs=require("node:fs");
const B=require("../blackjack.js"), Q=require("../quest-loop.js");
// Feed boundary values into the real shuffle. Discard the incomplete block
// above the final multiple of each range, then pick the last index (no swap).
// The resulting ordered shoe makes any skipped or re-drawn card visible.
{
  const samples=[];
  for (let n=312;n>1;n--) {
    const end=2**32-(2**32%n);
    if (end<2**32) samples.push(end,2**32-1);
    samples.push(end-1);
  }
  let reads=0;
  const mock={
    randomUUID:()=>crypto.randomUUID(),
    getRandomValues(buffer) {
      assert(reads<samples.length,"Unexpected random draw");
      buffer[0]=samples[reads++];
      return buffer;
    }
  };
  const src=fs.readFileSync(require.resolve("../blackjack.js"),"utf8");
  const engine=vm.runInNewContext(src+"\nBlackjack;",{crypto:mock});
  const ordered=Array.from({length:312},(_,i)=>i%52);
  for (const [bet,funds] of [[2,2],[100,5000]]) {
    reads=0;
    const r=engine.deal(bet,funds);
    assert.equal(reads,samples.length);
    assert.deepEqual(Array.from(r.record.shoe),ordered);
    assert.deepEqual(Array.from(r.hands[0].cards),[0,2]);
    assert.deepEqual(Array.from(r.dealer),[1,3]);
    const hit=engine.advance(r,"hit",funds);
    assert.deepEqual(Array.from(hit.hands[0].cards),[0,2,4]);
    const saved=engine.pending(JSON.parse(JSON.stringify(hit.record)),{});
    const done=engine.advance(engine.replay(saved),"stand",funds);
    assert.deepEqual(Array.from(done.dealer),[1,3,5,6]);
    assert.equal(done.net,0);
    assert.equal(reads,samples.length);
  }
}

function record(sequence) {
  const rest=Array.from({length:312},(_,i)=>i%52);
  const first=sequence.map(rank=>{
    const index=rest.indexOf(rank-1);
    assert(index>=0);
    return rest.splice(index,1)[0];
  });
  return {id:crypto.randomUUID(),shoe:first.concat(rest),bet:10,moves:[]};
}
const start=sequence=>B.replay(record(sequence));
const act=(r,m,funds=100)=>B.advance(r,m,funds);
for (const bet of [-10,0,1,1.5,3,NaN,Infinity,102]) assert.equal(B.deal(bet,100),null);
assert(B.validBet(2,2));
assert.deepEqual(B.score([0,13,8]),{total:21,soft:true});
assert.deepEqual(B.score([0,13,9]),{total:12,soft:false});
assert.equal(start([1,9,13,7]).net,15);
assert.equal(start([1,1,13,12]).net,0);
assert.equal(start([10,1,9,12]).net,-10);
const soft17=act(start([10,1,8,6,4]),"stand");
assert.equal(soft17.net,10);
assert.equal(soft17.dealer.length,2);
assert.equal(act(start([8,9,10,7,2]),"stand").net,0);
assert.equal(act(start([10,6,7,10,10]),"stand").net,10);
const bust=act(start([10,5,6,10,8]),"hit");
assert.equal(bust.net,-10);
assert.equal(bust.dealer.length,2);
assert.equal(act(bust,"hit"),null);
const open=start([5,10,6,9,10]);
assert.equal(act(open,"double",19),null);
assert.equal(act(open,"double",20).net,20);
assert.equal(act(open,"split"),null);
assert.equal(act(act(start([2,10,3,8,4]),"hit"),"double"),null);
const pair=start([8,10,8,8,3,10,2,9]);
assert.equal(act(pair,"split",19),null);
const split=act(pair,"split",20);
assert.equal(split.stake,20);
assert.equal(split.hands[1].cards.length,1);
assert.equal(act(split,"split"),null);
const second=act(split,"double",30);
assert.equal(second.active,1);
assert.equal(second.stake,30);
assert.equal(act(second,"double",39),null);
const done=act(second,"stand");
assert.equal(done.stake,30);
assert.deepEqual(done.hands.map(h=>h.result),["Win","Loss"]);
assert.equal(done.net,10);
const aces=act(start([1,10,1,8,10,10]),"split");
assert(aces.over);
assert.equal(aces.net,20);
assert.deepEqual(aces.hands.map(h=>h.cards.length),[2,2]);
// Ten-value cards can be mixed in either order. Match by value, not suit or rank.
for (const a of [10,11,12,13]) for (const b of [10,11,12,13]) {
  const tens=start([a,9,b,8,4,5]);
  assert(B.can(tens,"split",20));
  assert.equal(act(tens,"split",19),null);
  assert.deepEqual(act(tens,"split").hands.map(h=>h.cards),[[a-1,3],[b-1]]);
}
assert(!B.can(start([9,10,13,8]),"split",100));
const tensAgain=act(act(start([10,9,13,8,11,12]),"split"),"split");
assert.deepEqual(tensAgain.hands.map(h=>h.cards),[[9,11],[10],[12]]);
assert(B.can(tensAgain,"split",40));
assert.equal(act(tensAgain,"split",39),null);

// Re-split aces on both the first and second turn, then resume the round.
const aceRun=[1,10,1,8,1,4,5,1,3,6,7,10];
const aa=act(start(aceRun),"split");
assert.equal(aa.active,0);
for (const m of ["hit","stand","double","split"]) assert(B.can(aa,m,30));
assert.equal(act(aa,"double",29),null);
const hitAce=act(act(aa,"split"),"hit");
assert.equal(B.score(hitAce.hands[0].cards).total,20);
assert(!B.can(hitAce,"double",100));
const later=act(hitAce,"stand");
assert.equal(later.active,1);
assert.equal(act(later,"split",39),null);
const four=act(later,"split",40);
assert.equal(four.active,1);
assert.deepEqual(four.hands.map(h=>h.cards.length),[3,2,1,1]);
const resumedAces=B.replay(B.pending(JSON.parse(JSON.stringify(four.record)),{}));
assert.deepEqual(resumedAces.hands,four.hands);
assert.equal(resumedAces.stake,40);
assert.equal(act(resumedAces,"double",49),null);
const doubledAce=act(resumedAces,"double",50);
assert.equal(doubledAce.active,2);
assert.equal(doubledAce.hands[1].bet,20);
assert(B.can(doubledAce,"hit",50));
const settledAces=act(doubledAce,"stand",50);
assert(settledAces.over);
assert.deepEqual(settledAces.hands.map(h=>h.result),["Win","Win","Push","Win"]);
assert.equal(settledAces.net,40);

const saved=JSON.parse(JSON.stringify(second.record));
assert.deepEqual(B.replay(B.pending({...saved,stake:0},{})).hands,second.hands);
assert.equal(B.pending(saved,{}).stake,30);
assert.equal(B.pending(saved,{["round:"+saved.id]:0}),null);
assert.equal(B.pending({...saved,moves:["stand","hit"]},{}),null);
assert.equal(B.pending({...saved,shoe:Array(312).fill(7)},{}),null);
// Drive the live transaction path with reproducible cards and storage failures.
const page=fs.readFileSync(require.resolve("../index.html"),"utf8");
const S={journal:{[crypto.randomUUID()]:100},gold:{},challenge:{quest:{lossUnits:0}},blackjack:null};
let save=true, next;
const box={S,rolling:false,privateSave:null,renderCasinoBalance(){},renderChallenge(){},
  QuestLoop:Q,ChapterGold:require("../chapter-gold.js"),persistCore:()=>save,
  Blackjack:{...B,deal:(bet,wallet)=>B.validBet(bet,wallet)?B.replay(next):null}};
vm.createContext(box);
vm.runInContext(page.slice(page.indexOf("  function questBalance()"),page.indexOf("  function questTimer(")),box);
const move=(action,bet=10)=>box.playBlackjack(action,bet);
next=record([10,10,6,9,8]);
assert.equal(move("deal",102),null);
save=false;
assert.equal(move("deal"),null);
assert.equal(box.questBalance(),100);
save=true;
assert(move("deal"));
assert.equal(box.questBalance(),90);
assert.equal(move("deal"),null);
const pending=B.pending(JSON.parse(JSON.stringify(S.blackjack)),S.journal);
S.blackjack=pending;
assert.equal(box.questBalance(),90);
save=false;
assert.equal(move("hit"),null);
assert.equal(S.blackjack,pending);
assert.equal(box.questBalance(),90);
assert.equal(S.challenge.quest.lossUnits,0);
save=true;
assert.equal(move("hit").net,-10);
assert.equal(S.blackjack,null);
assert.equal(S.challenge.quest.lossUnits,10*Q.UNIT);
assert.equal(B.pending(pending,S.journal),null);
assert.equal(move("stand"),null);
assert.equal(box.questBalance(),90);
next=record([1,9,10,7]);
assert.equal(move("deal").net,15);
assert.equal(box.questBalance(),105);
assert.equal(S.challenge.quest.lossUnits,0);
next=record([8,10,8,8,3,10,2,9]);
move("deal");move("split");move("double");
assert.equal(box.questBalance(),75);
move("stand");
assert.equal(box.questBalance(),115);
assert.equal(Object.keys(S.journal).length,4);
next=record(aceRun);
for (const action of ["deal","split","split","hit","stand","split"]) assert(move(action));
assert.equal(box.questBalance(),75);
S.blackjack=B.pending(JSON.parse(JSON.stringify(S.blackjack)),S.journal);
assert(move("double"));
assert.equal(box.questBalance(),65);
assert.equal(move("stand").returned,90);
assert.equal(box.questBalance(),155);
assert.equal(Object.keys(S.journal).length,5);
// Lost hand, natural, split + double and four split hands + double.
assert.deepEqual(Q.casinoStats(S).blackjack,
  {rounds:4,wagered:100,net:55,best:40,wins:3,losses:1,ties:0});
assert.equal(S.blackjack,null);
for(let i=0;i<1000;i++) {
  let r=B.deal(10,40);
  while(!r.over) {
    const options=["hit","stand","double","split"].filter(a=>B.can(r,a,40));
    const resumed=B.pending(r.record,{});
    assert.equal(resumed.stake,r.stake);
    r=act(B.replay(resumed),options[i%options.length],40);
  }
  assert(r.stake<=40 && r.returned>=0 && Number.isSafeInteger(r.net));
  assert.equal(r.net,r.returned-r.stake);
}
console.log("Blackjack rules, splits, reload, settlement, loss tracking, rollback and 1,000 simulated hands passed.");
