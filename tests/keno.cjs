const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const K=require("../keno.js"),Q=require("../quest-loop.js");
const read=file=>fs.readFileSync(require.resolve("../"+file),"utf8");
const page=read("index.html"), worker=read("sw.js");
const numbers=Array.from({length:40},(_,i)=>i+1),draw=numbers.slice(0,10);
// Total hundredths paid across C(40,10) equally likely draws, computed
// independently from Stake's published table for each ticket size.
const totals={
  classic:[83918392272,83950994600,83933835480,83884908800,83906357700,83890010160,83902740372,83937742720,83897488600,83950054150],
  low:[83706477140,83787982960,83805142080,83852445600,83836214000,83925487800,83866481160,83921935200,83976765520,83714730910],
  medium:[83706477140,83624971320,83908096800,83734186800,83870996000,83778244000,83886000000,83853660800,83869244500,83896619800],
  high:[83918392272,83624971320,83908096800,83838532800,83824620000,83917372000,83886000000,83882032000,83888263000,83925447100]
};
for(const risk of Object.keys(totals)){
  for(let n=1;n<=10;n++){
    const table=K.payouts(risk,n);
    assert.equal(table.length,n+1);
    let mass=0,mean=0,rtp=0;
    for(const {hits,rate,probability} of table){
      const picks=[...draw.slice(0,hits),...numbers.slice(10,10+n-hits)];
      const result=K.score({stake:30,picks,risk,draw});
      assert.equal(result.hits,hits);
      assert.equal(result.returned,rate*3/10);
      assert.equal(result.net,(rate*3-300)/10);
      assert(Number.isInteger(rate) && rate>=(table[hits-1]?.rate||0));
      mass+=probability; mean+=hits*probability; rtp+=probability*rate/100;
    }
    assert(Math.abs(1-mass)<1e-12 && Math.abs(mean-n/4)<1e-12);
    assert.equal(Math.round(rtp*847660528*100),totals[risk][n-1]);
  }
}
for(const picks of [null,[],[0],[41],[2,2],["2"],[3.2],[NaN],numbers.slice(0,11)])
  assert.equal(K.draw(10,"classic",picks,100),null);
for(const stake of [0,1,5,-10,15,110,10.1,"10",NaN,Infinity])
  assert.equal(K.draw(stake,"high",[1],100),null);
for(const risk of ["__proto__","constructor","unknown",null]) assert.equal(K.draw(10,risk,[1],100),null);
assert(!K.allowed(10,"classic",[1],"10"));
assert(!K.allowed(1e11,"high",draw,1e11));
for(let i=0;i<1000;i++){
  const {record,net}=K.draw(10,"classic",draw,10);
  assert.equal(record.draw.length,10);
  assert.equal(new Set(record.draw).size,10);
  assert(record.draw.every(n=>numbers.includes(n)));
  const key="round:"+record.id;
  assert.deepEqual(K.restore(record,{[key]:net}),record);
  assert.equal(K.restore(record,{[key]:net+1}),null);
  assert.equal(K.restore({...record,draw:Array(10).fill(1)},{[key]:net}),null);
}
let calls=0;
const rng={crypto:{getRandomValues(a){a[0]=calls++?0:0xffffffff;}}};
vm.runInNewContext(read("keno.js")+";this.K=Keno;",rng);
assert.deepEqual(Array.from(rng.K.sample()),draw);
assert.equal(calls,11);
assert.deepEqual(Array.from(rng.K.sample()),draw);

// Exercise the real save transaction while both card tables have reserved bets.
const S={journal:{[crypto.randomUUID()]:100},gold:{},challenge:{quest:{lossUnits:0}},blackjack:{stake:10},poker:{stake:20},keno:null};
let ok=false;
const box={S,rolling:false,privateSave:null,renderCasinoBalance(){},renderChallenge(){},QuestLoop:Q,
  ChapterGold:require("../chapter-gold.js"),persistCore:()=>ok,Keno:{...K,
    draw:(stake,risk,picks,funds)=>K.allowed(stake,risk,picks,funds)?
      K.score({stake,risk,picks,id:"keno-"+crypto.randomUUID(),draw}):null}};
vm.runInNewContext(page.slice(page.indexOf("  function questBalance()"),page.indexOf("  function questTimer(")),box);
assert.equal(box.playKeno(10,"high",[40]),null);
assert.equal(box.questBalance(),70);
assert.equal(S.keno,null);
ok=true;
assert.equal(box.playKeno(80,"classic",[1]),null);
const miss=box.playKeno(10,"high",[40]);
assert.equal(box.questBalance(),60);
assert.equal(S.challenge.quest.lossUnits,600000);
assert.equal(box.settleCasinoRound(miss.record.id,10,0),false);
assert.equal(box.playKeno(10,"high",[1]).returned,39.6);
assert.equal(box.questBalance(),89.6);
assert.equal(S.challenge.quest.lossUnits,0);
const saved=S.keno;
ok=false;
assert.equal(box.playKeno(10,"high",[1]),null);
assert.equal(S.keno,saved);
assert.equal(box.questBalance(),89.6);
let stored=JSON.stringify({journal:S.journal,keno:saved});
assert.deepEqual(Q.casinoStats(S).keno,
  {rounds:2,wagered:20,net:19.6,best:29.6,wins:1,losses:1,ties:0});
const start=page.indexOf("  function persistCore()");
const state={estimates:{}},reload={S:state,Keno:K,QuestLoop:Q,ChapterGold:box.ChapterGold,
  storedCore:stored,STORE_KEY:"demo",NAMES:{},byKey:{},games:[],keyOf:String,
  sagaStore:{getItem:()=>stored,setItem:(key,v)=>stored=v},cleanSpinPools:()=>[],cleanPackData:()=>({})};
vm.runInNewContext(page.slice(start,page.indexOf("  function scope()",start)),reload);
reload.restore();
assert(reload.persistCore());
state.keno=null;
reload.restore();
assert.deepEqual(JSON.parse(JSON.stringify(state.keno)),saved);
assert.deepEqual(JSON.parse(JSON.stringify(state.journal)),S.journal);
// Even the last verifiable ticket in a pre-tracking save must stay excluded.
assert.equal(Q.casinoStats(state).total.rounds,0);
for (const src of ["casino-dealers.jpg","keno.js","keno-table.js","keno.css","blackjack-dealer.js","blackjack.css","interface.css"]) {
  const url=page.match(new RegExp('(?:src|href)="('+src+'[^"]*)"'))[1];
  assert(worker.includes('"'+url+'"'),"Missing offline asset "+src);
}
console.log("Keno passed all 40 tables, 1,000 draws, save recovery and shared wallet tests.");

// An already settled ticket keeps its old result and cannot credit a second time.
const old={id:crypto.randomUUID(),stake:10,picks:[1],draw,risk:"high"};
const legacy=K.restore(old,{["round:"+old.id]:29});
assert.equal(K.score(legacy).returned,39);
assert.equal(K.restore(old,{["round:"+old.id]:29.6}),null);
const rates=(picks,hits)=>Object.keys(totals).map(r=>K.payouts(r,picks)[hits].rate/100);
assert.deepEqual(rates(1,0),[0,0.7,0.4,0]);
assert.deepEqual(rates(1,1),[3.96,1.85,2.75,3.96]);
assert.deepEqual(rates(10,4),[2.25,1.3,2,3.5]);
assert.deepEqual(rates(10,10),[100,1000,1000,1000]);
ok=true;
assert.equal(box.playKeno(10,"classic",[1,2,11,12,13,14,15]).returned,4.7);
assert.equal(box.questBalance(),84.3);
assert.equal(S.challenge.quest.lossUnits,318000);
assert.equal(box.settleCasinoRound("cardRound",20,20),true);
assert.equal(box.settleCasinoRound("invalid",20,20.1),false);
assert.equal(box.settleCasinoRound("keno-"+crypto.randomUUID(),10,10.01),false);
assert.equal(Q.terms({rate:60,price:85,playUnits:0},84.3).needed,60);
for(let i=0;i<7;i++) box.playKeno(10,"classic",[1,2,11,12,13,14,15]);
assert.equal(box.questBalance(),47.2);
S.journal=Q.clean(JSON.parse(JSON.stringify(S.journal)));
assert.equal(box.questBalance(),47.2);

// Drive the actual controller using an isolated wallet and a manual clock.
function element(){
  return {children:[],dataset:{},validity:{},value:"",get valueAsNumber(){return Number(this.value)},
    style:{setProperty(){}},classList:{toggle(){},remove(){}},focus(){},
    setAttribute(key,val){this[key]=val},append(node){this.children.push(node)},replaceChildren(){this.children=[]}};
}
const nodes=new Map([...page.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],element()]));
const kn=name=>nodes.get("kn-"+name);
const jobs=new Set();
function tick(){
  const [job]=jobs;
  assert(job);
  jobs.delete(job);
  job();
}
let hidden,storedTicket=null,rounds=0,credits=100,reduced={matches:false};
const document={hidden:false,createElement:element,getElementById:id=>nodes.get(id),
  addEventListener:(event,listener)=>{if(event==="visibilitychange")hidden=listener}};
const ui={document,Keno:K,DealerCat:{mount:()=>({play(){}})},matchMedia:()=>reduced,
  MutationObserver:class{observe(){}},setTimeout(fn){jobs.add(fn);return fn},clearTimeout:fn=>jobs.delete(fn)};
vm.runInNewContext(read("keno-table.js"),ui);
const controller=ui.mountKeno({available:()=>credits,last:()=>storedTicket,refreshWallet:()=>controller.refresh(),
  commit(stake,risk,picks){
    const result=box.Keno.draw(stake,risk,picks,credits);
    if(!result)return null;
    credits+=result.net;rounds++;storedTicket=result.record;
    return result;
  }});
kn("risk").value="high";kn("count").value="3";
kn("open").onclick();
assert.equal(kn("grid").children.length,40);
kn("grid").children[39].onclick();
kn("amount").value="15";kn("amount").oninput();
assert(kn("play").disabled);
kn("amount").value="10";kn("amount").oninput();
assert(!kn("play").disabled);
kn("play").onclick();
kn("play").onclick();
assert.equal(rounds,1);
assert.equal(credits,90);
assert(controller.animating());
for(let i=0;i<10;i++)tick();
assert(!controller.animating());
assert.equal(kn("balls").children[9].textContent,10);
assert.equal(kn("hits").textContent,"0 hits");
assert.equal(jobs.size,0);
kn("auto").onclick();
kn("count").value="10";kn("count").onchange();
assert(kn("play").disabled);
kn("count").value="3";kn("count").onchange();
kn("play").onclick();
assert.equal(kn("play").textContent,"Stop Auto");
kn("play").onclick();
for(let i=0;i<10;i++)tick();
assert.equal(rounds,2);
assert.equal(jobs.size,0);
reduced.matches=true;
kn("play").onclick();
for(let i=0;i<5;i++) tick();
assert.equal(rounds,5);
assert.equal(credits,50);
assert.equal(jobs.size,0);
kn("play").onclick();
document.hidden=true;hidden();
assert.equal(jobs.size,0);
assert(!controller.animating());
document.hidden=false;hidden();
kn("play").onclick();
tick();
kn("back").onclick();
assert.equal(jobs.size,0);
kn("open").onclick();
assert.equal(kn("play").textContent,"Play");
assert.equal(rounds,7);
assert.equal(credits,30);
assert.equal(kn("balls").children[0].textContent,1);
storedTicket=legacy;
controller.refresh();
assert.match(kn("status").textContent,/Previous rates.*39 Gold/);
assert.match(kn("odds").textContent,/Next draw.*39\.6 Gold/);
console.log("Keno controller passed manual, Auto, stop, visibility and navigation tests.");
