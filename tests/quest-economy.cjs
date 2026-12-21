// Run with node tests/quest-economy.cjs. No browser, network, or profile data.
const assert=require("node:assert/strict");
const Q=require("../quest-loop.js");
const pool=[];
// The percentage sets the limit. No fixed hour cap, even on future long games.
for (const [index,percent] of [22.5,25,27.5,30,32.5].entries()) {
  const q=Q.quote(100,index+1);
  assert.equal(q.commitmentPercent,percent);
  assert.equal(q.openingSeconds,percent*3600);
  assert.equal(q.price,percent*900);
}
assert.equal(Q.quote(38,4).price,10260);
assert.equal(Q.quote(38,4).payout,12825);
assert.equal(Q.quote(3,3).openingSeconds,2968); // 742.5 Gold rounds down
assert.throws(()=>Q.quote(0,3),RangeError);
assert.throws(()=>Q.quote(1,6),RangeError);
assert.throws(()=>Q.quote(NaN,2),RangeError);
const yields=new Map([[0.5,[]],[1,[]],[2,[]]]);
for (const [key,route] of Q.routes) {
  const [platform,title]=key.split("|");
  const q=Q.create({platform,title},"test");
  pool.push({i:pool.length});
  assert.ok(Q.valid(q));
  const target=route.hours*3600*(8+route.difficulty)/40;
  assert.ok(q.openingSeconds<=target && q.openingSeconds>target-4);
  assert.equal(q.payout,Math.round(q.price*1.25));
  assert.ok(q.payout>Q.playGold(q,route.hours*3600));
  assert.equal(q.rate,900);
  assert.equal(q.steadyRate,60);
  assert.deepEqual(q.marks,[1,2,3].map(n=>Math.round(q.price*n/100)));
  assert.equal(Q.terms(q,0).needed,q.openingSeconds);
  assert.ok(q.openingSeconds<=route.hours*3600/3);
  for(let balance=0;balance<=q.price;balance++){
    const {needed}=Q.terms(q,balance);
    assert.equal(needed,4*(q.price-balance));
    assert.equal(balance+Q.playGold(q,needed),q.price);
    if(needed) assert.equal(balance+Q.playGold(q,needed-1),q.price-1);
  }
  assert.equal(Q.playGold(q,q.openingSeconds+3600)-q.price,60);
  for (const speed of [0.5,1,2]) {
    const hours=route.hours*speed;
    const total=Q.playGold(q,hours*3600)+q.payout+q.marks.reduce((a,b)=>a+b,0);
    yields.get(speed).push(total/hours);
  }
  assert.equal(Q.playGold(q,q.openingSeconds),q.price);
  assert.equal(Q.playGold(q,q.openingSeconds-1),q.price-1);
  assert.equal(Q.playGold(q,q.openingSeconds+60),q.price+1);
  for(const t of [0,1,2,3,4,59,60,q.openingSeconds-4,q.openingSeconds-1,q.openingSeconds,q.openingSeconds+17]){
    q.sessions=[{seconds:t}];
    for(const wallet of [0,1,Q.earned(q),q.price-1,q.price,q.price+1]){
      const {gap,needed}=Q.terms(q,wallet);
      assert.equal(gap,Math.max(0,q.price-wallet));
      const delta=s=>Q.playGold(q,t+s)-Q.earned(q);
      assert.ok(delta(needed)>=gap);
      if (gap) assert.ok(needed>0 && delta(needed-1)<gap);
      else assert.equal(needed,0);
    }
  }
  q.sessions=[];
  for (const [i,n] of [1,31,15,q.openingSeconds-46,92].entries()) {
    assert.ok(Q.addSession(q,String(i),n));
    assert.ok(!Q.addSession(q,String(i),n));
  }
  assert.equal(Q.earned(q),Q.playGold(q,q.openingSeconds+93));
  let journal={};
  for(const i of [0,1,2]){
    const completed=Math.ceil(q.goals.length*(i+1)/4);
    for(let j=0;j<completed;j++)q.checks[j]=true;
    assert.equal(Q.award(q,q,journal),q.marks[i]);
    q.checks[completed-1]=false;
    assert.equal(Q.award(q,q,journal),0);
    journal=Q.clean(JSON.parse(JSON.stringify(journal)));
    q.checks[completed-1]=true;
    assert.equal(Q.award(q,q,journal),0);
  }
  assert.equal(Q.bonus(q),q.marks.reduce((sum,n)=>sum+n,0));
  const again=Q.create({platform,title},"test");
  assert.equal(Q.award(again,q,journal),0);
  assert.equal(Q.bonus(again),0);
  for(const [h,d] of [[route.hours+1,route.difficulty],[route.hours,route.difficulty+1]]){
    if(d>5) continue;
    const harder=Q.quote(h,d);
    assert.ok(harder.price>q.price && harder.payout>q.payout);
  }
}
const history=pool.map(({i})=>({i,quest:true,s:"released"}));
for(let size=1;size<=pool.length;size++){
  const result=Q.freshPool(pool.slice(0,size),history);
  assert.equal(result.length,size-Math.min(Math.floor(size/2),3));
  if(size>1) assert.ok(!result.some(g=>g.i===0));
}
// At a given pace, picking a long game should not slash expected Gold per hour.
for (const [pace,rates] of yields) {
  const low=Math.min(...rates),high=Math.max(...rates);
  assert.ok(high/low < 1.22);
  console.log("Time vs estimate",pace,"x, total Gold/hour",Math.round(low),"-",Math.round(high));
}
// A chapter accepted on the former six-hour cap must not be repriced.
const capped={economy:2,game:"wii|Super Mario Galaxy",version:"Wii",goals:["A","B"],
  hours:38,difficulty:4,price:5400,payout:11975,rate:900,steadyRate:180,
  openingSeconds:21600,marks:[54,108,162],collected:[0,0,0],sessions:[{seconds:21540}]};
const reloaded=JSON.parse(JSON.stringify(capped));
assert.ok(Q.valid(reloaded));
assert.equal(Q.terms(reloaded,5385).needed,60);
assert.equal(Q.terms(reloaded,5355).needed,660);
assert.equal(Q.playGold(reloaded,25200),5580);
assert.equal(reloaded.payout,11975);
const before={...Q.create({platform:"n64",title:"Super Mario 64"},"test"),
  rate:900,price:4200,payout:3325,openingSeconds:16800,steadyRate:60,marks:[42,84,126],sessions:[{seconds:20400}]};
const stored=JSON.parse(JSON.stringify(before));
assert.ok(Q.valid(stored));
assert.equal(Q.earned(stored),4260);
assert.equal(Q.terms(stored,4140).needed,3600);
assert.equal(Q.award(stored,{goals:[1,2,3,4],checks:{0:true}},{}),42);
// At least two possibilities remain when three or more games qualify.
// While a fresh choice exists, two unseen options beat every released one.
const rounds=[];
for (let n=0;n<pool.length-1;n++) {
  const options=Q.freshPool(pool,rounds);
  assert.ok(options.length>=2);
  assert.ok(options.every(g=>!rounds.some(c=>c.i===g.i)));
  rounds.unshift({i:options[0].i,quest:true,s:"released"});
}
const lastRound=Q.freshPool(pool,rounds);
assert.ok(lastRound.length>=2);
assert.ok(lastRound.some(g=>!rounds.some(c=>c.i===g.i)));
assert.deepEqual(Q.freshPool(pool,history.map(c=>({...c,s:"invalid"}))),pool);
assert.deepEqual(Q.freshPool(pool,history.map(c=>({...c,practice:true}))),pool);
const accepted={...Q.create({platform:"n64",title:"Super Mario 64"},"test"),
  rate:1200,price:1400,payout:3325,openingSeconds:4200,steadyRate:60,marks:[70,140,210],sessions:[{seconds:3600}]};
const loaded=JSON.parse(JSON.stringify(accepted));
assert.ok(Q.valid(loaded));
assert.equal(Q.earned(loaded),1200);
assert.equal(Q.playGold(loaded,4260),1401);
assert.equal(Q.terms(loaded,1200).needed,600);
loaded.checks[0]=true;
assert.equal(Q.award(loaded,loaded,{}),70);
const original={price:545,payout:5500,rate:120,sessions:[{seconds:1800}]};
assert.equal(Q.earned(original),60);
assert.equal(Q.terms(original,60).needed,14550);
assert.equal(Q.award(original,null,{}),0);
console.log("Passed",pool.length,"routes, including legacy rates, milestone replay, draw variety and buyout boundaries.");
// Illustrative campaigns. A player masters at the estimated time, or wants
// to leave immediately and plays only to earn any missing Gold. No other spending.
// End each campaign after 30 draws or when all games have been mastered.
// Break out the first, middle and last draws so late-game savings cannot
// hide the time needed for early exits. Assume first-time milestone rewards
// on mastery, no progress on releases and no extra spending.
function simulate(engine,scenario,chance,pace=1,sampleCount=5000) {
  let seed=997;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const games=Array.from(engine.routes,([game,{hours,difficulty}],i)=>({i,game,...engine.quote(hours,difficulty)}));
  const stages=["1-5","6-15","16-30"].map(range=>({range,exits:0,paid:0,wait:0,fullRepeat:0}));
  for(let k=0;k<sampleCount;k++){
    let wallet=0,remaining=games.slice(),history=[];
    for(let a=0;a<30 && remaining.length;a++){
      const result=stages[a<5?0:a<15?1:2];
      const choices=engine.freshPool(remaining,history);
      const g=choices[Math.floor(choices.length*rand())];
      const done=rand()<chance(g);
      if(done) {
        wallet+=engine.playGold(g,g.hours*pace*3600)+g.payout+g.marks.reduce((a,b)=>a+b,0);
        remaining=remaining.filter(x=>x.i!==g.i);
      } else {
        result.exits++;
        const {needed}=engine.terms({...g,sessions:[]},wallet);
        if(!needed) result.paid++;
        if(needed===g.openingSeconds && history.some(c=>c.i===g.i)) result.fullRepeat++;
        result.wait+=needed/60;
        wallet+=engine.playGold(g,needed)-g.price;
        assert.ok(wallet>=0);
      }
      history.unshift({i:g.i,quest:true,s:done?"done":"released"});
    }
  }
  const total=stages.reduce((t,x)=>{
    for(const k of ["paid","exits","wait","fullRepeat"]) t[k]+=x[k];
    return t;
  },{range:"All",paid:0,exits:0,wait:0,fullRepeat:0});
  return [...stages,total].map(x=>({scenario,draws:x.range,instantPct:(100*x.paid/x.exits).toFixed(1),
    meanMinutes:(x.wait/x.exits).toFixed(1),fullRepeatPct:(100*x.fullRepeat/x.exits).toFixed(1)}));
}
console.table([
  ...[.1,.2,.25,1/3,.5].flatMap(chance=>simulate(Q,Math.round(chance*100)+"%",()=>chance)),
  ...simulate(Q,"33% at double time",()=>1/3,2),
  ...simulate(Q,"Prefers short games",g=>g.hours<=8 ? 0.75 : 0.125)
]);
