const QuestLoop = (() => {
  const ledger = typeof ReleaseData !== "undefined" ? ReleaseData : require("./release-data.js");
  // Optional difficulty overrides. Every audited release can be drawn.
  const ratings = new Map([
    ["snes|Super Mario World", 2],
    ["3ds|Super Mario 3D Land", 4],
    ["nes|Kirby's Adventure", 2],
    ["nes|Mega Man 2", 3],
    ["snes|Super Metroid", 3],
    ["snes|Mega Man X", 3],
    ["n64|Super Mario 64", 3],
    ["ds|Super Mario 64 DS", 3],
    ["gamecube|Super Mario Sunshine", 4],
    ["wii|Super Mario Galaxy", 4],
    ["wii-u|New Super Mario Bros. U", 4],
    ["wii-u|Super Mario 3D World", 4],
    ["game-boy|Kirby's Dream Land", 2],
    ["game-boy-color|Wario Land 3", 3],
    ["game-boy-advance|Metroid Fusion", 3],
    ["ps1|Spyro the Dragon", 2],
    ["ps2|Jak and Daxter: The Precursor Legacy", 2],
    ["genesis|Sonic The Hedgehog", 3],
    ["psp|Mega Man: Maverick Hunter X", 4],
    ["dsiware|Shantae: Risky's Revenge", 2],
    ["wiiware|World of Goo", 4]
  ]);
  // Keep reviewed releases distinct from the imported HLTB snapshot.
  // Evidence and the attempt model are in tools/estimate-review.md.
  const reviewed = new Map([
    ["nes|Home Alone", {hours:6.5, confidence:"low",
      note:"Blind first playthrough without guides or exploits, including failed attempts and achievement cleanup."}]
  ]);
  const sharedIds = new Set();
  {
    const firstSystem = new Map();
    for (const [key,[,id]] of Object.entries(ledger.games)) {
      if (!id) continue;
      const system=key.split("|")[0];
      if (firstSystem.has(id) && firstSystem.get(id)!==system) sharedIds.add(id);
      else firstSystem.set(id,system);
    }
  }
  function validHours(n) {
    return Number.isFinite(n) && n>=0.01 && n<=100000;
  }
  function cleanEstimates(raw) {
    return Object.fromEntries(Object.entries(raw||{}).filter(([key,n])=>
      Object.hasOwn(ledger.games,key) && validHours(n)));
  }
  function valuation(key,estimates) {
    const entry=ledger.games[key];
    if (!entry) return null;
    let [hours,id,samples,year,basis,match,cohort]=entry;
    const review=reviewed.get(key);
    if (validHours(estimates?.[key])) {
      hours=estimates[key];
      basis="manual";
      id=null;
      samples=0;
    } else if (review) {
      hours=review.hours;
      basis="reviewed";
      id=null;
      samples=0;
    }
    const difficulty=ratings.get(key) ?? 3;
    const {payout}=quote(hours,difficulty);
    return {hours,id,samples,year,basis,match,cohort,payout,difficulty,
      shared:sharedIds.has(id),review:basis==="reviewed"?review:null,provisional:!ratings.has(key)};
  }
  // Freeze prior earnings at the original rates before changing future terms.
  function reprice(q,value) {
    return {...q,playUnits:units(q),...quote(value.hours,value.difficulty),
      manualEstimate:value.basis==="manual"};
  }
  function quote(hours,difficulty) {
    if (!Number.isFinite(hours) || hours<=0 || !Number.isInteger(difficulty) ||
        difficulty<1 || difficulty>5) throw new RangeError("Invalid Quest estimate");
    const rate=900, steadyRate=60;
    const commitmentPercent=20+2.5*difficulty;
    const exact=hours*(8+difficulty)*rate/40;
    // Snap down to whole Gold (four seconds each). The opening rate lasts
    // exactly until play alone pays the fee, even for fractional minutes.
    const price=Math.max(1,Math.floor(exact+exact*Number.EPSILON));
    const openingSeconds=price*3600/rate;

    const payout=Math.round(price/2);
    return {economy:2,hours,difficulty,commitmentPercent,price,payout,rate,steadyRate,
      openingSeconds};
  }
  function create(g,version) {
    const game=g.platform+"|"+g.title;
    const {hours,difficulty,basis}=g.value || valuation(game);
    return {id:crypto.randomUUID(),game,version,sessions:[],manualEstimate:basis==="manual",
      timer:null,first:"",verdict:"",...quote(hours,difficulty)};
  }
  // Skip recent draws, then favor the least-drawn games. Keep the last
  // unseen title in a random field instead of forcing a known final pick.
  function freshPool(pool,history) {
    if (pool.length<2) return pool;
    const recent=new Set(), draws=new Map();
    for (const c of history) {
      if (c.practice || c.s==="invalid" || !c.quest) continue;
      if (recent.size<3) recent.add(c.i);
      draws.set(c.i,(draws.get(c.i)||0)+1);
    }
    const excluded=new Set();
    for (const i of recent) {
      if (excluded.size===Math.floor(pool.length/2)) break;
      if (pool.some(g=>g.i===i)) excluded.add(i);
    }
    const available=pool.filter(g=>!excluded.has(g.i));
    const countDraws=g=>draws.get(g.i)||0;
    const fewest=Math.min(...available.map(countDraws));
    const leastDrawn=available.filter(g=>countDraws(g)===fewest);
    return leastDrawn.length>=2 ? leastDrawn : available;
  }
  const clock = seconds => [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
    .map(v=>String(v).padStart(2,"0")).join(":");
  const sessionMs = q => q.sessions.reduce((s,a)=>s+Math.round(a.seconds*1000),0);
  const seconds = q => Math.floor(sessionMs(q)/1000);
  // Round once on cumulative time, including across the rate change. A pause or
  // splitting a session must not change a single Gold of the total.
  function playGold(q,time) {
    const opening=q.economy===2 ? Math.min(time,q.openingSeconds) : time;
    return Math.floor((opening*q.rate+(time-opening)*(q.steadyRate||0))/3600);
  }
  // One unit is 1/60,000 Gold. Every millisecond earns 15, 5 or 1 units.
  // An old save seeds this counter just once from its locked playtime rates.
  const UNIT=60000;
  function units(q) {
    if (Number.isFinite(q.playUnits) && q.playUnits>=0) return q.playUnits;
    const ms=sessionMs(q);
    const first=q.economy===2?Math.min(ms,q.openingSeconds*1000):ms;
    return (first*q.rate+(ms-first)*(q.steadyRate||0))/60;
  }
  const earned=q=>Math.floor(units(q)/UNIT);
  function currentRates(q) {
    return q.economy===2 && q.rate===900 && q.steadyRate===60;
  }
  // Build the remaining intervals in credit units. Deduct only actual recovery
  // earnings from losses. Crossing the buyout with savings never cuts 900 short.
  function intervals(q,balance) {
    const e=units(q), gap=Math.max(0,(q.price-Math.floor(balance))*UNIT-e%UNIT);
    const first=Math.max(0,(currentRates(q)?q.price*UNIT:
      q.economy===2?q.openingSeconds*q.rate*1000/60:Infinity)-e);
    const recovery=currentRates(q)?Math.min(q.lossUnits||0,Math.max(0,gap-first)):0;
    return [{limit:first,rate:q.rate},{limit:recovery,rate:300,recovery:true},
      {limit:Infinity,rate:q.steadyRate||q.rate}];
  }
  // Settle daily bonuses at the instant each threshold is crossed. Recovery
  // uses the resulting wallet even when a single confirmation spans the hour.
  function project(q,balance,ms,due=[]) {
    let elapsed=0, current=q;
    for (const step of due) {
      const next=accrue(current,balance,step.offsetMs-elapsed);
      balance+=Math.floor(next.playUnits/UNIT)-earned(current)+step.gold;
      current={...current,...next};
      elapsed=step.offsetMs;
    }
    return accrue(current,balance,ms-elapsed);
  }
  function accrue(q,balance,ms) {
    let playUnits=units(q), lossUnits=q.lossUnits||0;
    for (const part of intervals(q,balance)) {
      if (!ms) break;
      const delta=Math.min(part.limit,ms*part.rate/60);
      playUnits+=delta;
      if (part.recovery) lossUnits=Math.max(0,lossUnits-delta);
      ms=Math.max(0,ms-delta*60/part.rate);
    }
    return {playUnits,lossUnits};
  }
  // Only new Keno tickets can settle to tenths. Keep other journals in whole Gold.
  const kenoId=id=>/^keno-[a-f0-9-]{36}$/.test(id);
  const validTenths=n=>typeof n==="number" && Number.isSafeInteger(n*10);
  function roundResult(q,journal,balance,id,stake,returned) {
    const key="round:"+id;
    if (typeof id!=="string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(id) || Object.hasOwn(journal,key) ||
        !Number.isSafeInteger(stake) || !validTenths(balance) ||
        !(kenoId(id) ? validTenths(returned) : Number.isSafeInteger(returned)) ||
        stake<1 || stake>balance || returned<0) return null;
    const delta=returned*10-stake*10, net=delta/10, unitsDelta=delta*(UNIT/10);
    if (!Number.isSafeInteger(balance*10+delta) || !Number.isSafeInteger(unitsDelta)) return null;
    const lossUnits=q?Math.max(0,(q.lossUnits||0)-unitsDelta):0;
    if (!Number.isFinite(lossUnits) || lossUnits>Number.MAX_SAFE_INTEGER) return null;
    return {journal:{...journal,[key]:net},quest:q?{...q,lossUnits}:null};
  }
  // Only rounds settled with a wager record count toward lifetime stats.
  // The journal remains the single source of truth for each round's net.
  const casinoGames = ["blackjack","poker","keno"];
  function cleanWagers(raw,journal) {
    const wagers={};
    for (const [key,entry] of Object.entries(raw||{})) {
      if (!key.startsWith("round:") || !Object.hasOwn(journal,key) ||
          !Array.isArray(entry) || entry.length!==2) continue;
      const [game,amount]=entry;
      if (!casinoGames.includes(game) || (game==="keno")!==kenoId(key.slice(6)) ||
          !Number.isSafeInteger(amount) || amount<1 || journal[key]<-amount) continue;
      wagers[key]=[game,amount];
    }
    return wagers;
  }
  function casinoStats({wagers,journal}) {
    const empty=()=>({rounds:0,wagered:0,net:0,best:0,wins:0,losses:0,ties:0});
    const stats={total:empty()};
    for (const game of casinoGames) stats[game]=empty();
    for (const [key,[game,amount]] of Object.entries(wagers||{})) {
      const net=journal[key];
      for (const row of [stats.total,stats[game]]) {
        row.rounds++;
        row.wagered+=amount;
        row.net+=Math.round(net*10); // Sum fractional Keno results in tenths.
        row.best=Math.max(row.best,net);
        if (net>0) row.wins++;
        else if (net<0) row.losses++;
        else row.ties++;
      }
    }
    for (const row of Object.values(stats)) row.net/=10;
    return stats;
  }
  // Old saves can contain previously paid credits. Their journal entries
  // remain part of the wallet, but no new credits are generated.
  const legacyCredit=q=>q.legacyCredit ?? (q.collected||[]).reduce((a,b)=>a+b,0);
  function snapshot(q) {
    const {goals,checks,achievements,source,noSet,marks,collected,...rest}=q;
    if (achievements?.id && !rest.raSetId) rest.raSetId=achievements.id;
    const old=achievements || q;
    if (old.goals?.length) {
      const done=old.goals.filter((_,i)=>old.checks?.[i]).length;
      rest.legacyProgress=Math.floor(100*done/old.goals.length);
    }
    if (legacyCredit(q)) rest.legacyCredit=legacyCredit(q);
    return rest;
  }
  const elapsed = t => t ? t.ms + (t.start ? Math.max(0,Date.now()-t.start) : 0) : 0;
  // Only corrupted or explicitly withdrawn draws can be voided.
  const withdrawn = new Set();
  const eligible=(key,version)=>Object.hasOwn(ledger.games,key) && !withdrawn.has(key+"|"+version);
  // Only a verified absence of a set or a completed sync allows mastery.
  function mastery({supported,linked,state,knownId,consoleId,skipped=[]}) {
    if (!supported && !knownId) return {mode:"manual",allowed:true};
    if (state?.s==="none" && !knownId && state.verified) return {mode:"manual",allowed:true};
    if (!linked) return {mode:"link",allowed:false};
    if (!state || state.s==="loading") return {mode:"loading",allowed:false};
    if (state.s!=="ok" || !state.id || (knownId && state.id!==knownId) ||
        (consoleId && state.consoleId!==consoleId) || !Array.isArray(state.list) ||
        !state.list.length || state.list.length!==state.total) return {mode:"error",allowed:false};
    const required=state.list.filter(a=>!skipped.includes(Number(a.ID)));
    if (!required.length) return {mode:"error",allowed:false};
    const earned=required.filter(a=>a.DateEarned || a.DateEarnedHardcore).length;
    return {mode:"set",earned,total:required.length,allowed:earned===required.length};
  }
  function setIndex(rows,consoleId,normalize) {
    if (!Array.isArray(rows) || !rows.length) throw new Error("Empty game directory");
    const index=Object.create(null);
    for(const game of rows) {
      if (!game?.Title || !Number.isSafeInteger(+game.ID) || +game.ID<=0 ||
          (game.ConsoleID!=null && +game.ConsoleID!==consoleId) ||
          game.NumAchievements==null || !Number.isInteger(+game.NumAchievements) || +game.NumAchievements<0)
        throw new Error("Invalid game directory");
      if (/\[Subset|~(Hack|Homebrew|Demo|Prototype|Test Kit|Unlicensed|Subset)/i.test(game.Title)) continue;
      for (const title of game.Title.replace(/~[^~]*~\s*/g,"").split(/\s+\|\s+/)) {
        const key=normalize(title), n=+game.NumAchievements;
        if(key && (!index[key] || index[key][1]<n)) index[key]=[+game.ID,n];
      }
    }
    if (!Object.keys(index).length) throw new Error("Missing game directory");
    return index;
  }
  function valid(q) {
    if (q.economy===2 && (!q.game || !Number.isSafeInteger(q.openingSeconds) || q.openingSeconds<=0 ||
        !Number.isSafeInteger(q.steadyRate) || q.steadyRate<=0)) return false;
    return !!q.version && !withdrawn.has(q.game+"|"+q.version) && Array.isArray(q.sessions) &&
      [q.rate,q.price,q.payout].every(n=>Number.isSafeInteger(n)&&n>0);
  }
  // Redemption is a separate, permanent credit per release. The original
  // journal line still contains its playtime less the actual buyout.
  function redemption(state,c) {
    const q=c.quest, key="redeem:"+q.game;
    if (!q.game || c.practice || Object.hasOwn(state.journal,key)) return null;
    const same=other=>!other.practice && other.quest?.game===q.game;
    if (state.log.some(other=>same(other) && other.s==="done")) return null;
    const released=state.log.find(other=>same(other) && other.s==="released" &&
      valid(other.quest) && Object.hasOwn(state.journal,other.quest.id));
    if (!released || (c.s==="released" && (released!==c || state.challenge?.i===c.i))) return null;
    const old=released.quest, paid=old.paid ?? old.price;
    if (!Number.isSafeInteger(paid) || paid<1 || state.journal[old.id]!==earned(old)-paid) return null;
    const mastery=valuation(q.game,state.estimates)?.payout ?? Math.round(q.price/2);
    return {key,source:old.id,paid,mastery,reward:mastery+Math.round(0.4*paid)};
  }
  function settledGold(c) {
    const q=c.quest;
    if (c.s==="released" || q.redemption?.source===q.id) return earned(q)-(q.paid ?? q.price);
    return earned(q)+(q.redemption?0:q.payout);
  }
  // Each milestone is a separate, permanent credit shared across chapters.
  // The confirmation date stays fixed if the player changes time zones.
  const dailySteps=[{minutes:15,gold:10},{minutes:30,gold:20},{minutes:60,gold:30}];
  const streakStep=5, streakCap=7;
  const dailyBase=dailySteps.reduce((sum,step)=>sum+step.gold,0);
  const dailyTotal=dailyBase+(streakCap-1)*streakStep;
  const streakBonus=prior=>Math.min(prior,streakCap-1)*streakStep;
  function localDay(at=Date.now()) {
    const d=new Date(at), pad=n=>String(n).padStart(2,"0");
    return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  }
  // The paid hour is the permanent proof of a completed day, including
  // pre-streak credits. Walk local calendar days, not fixed 24-hour spans.
  function previousDays(journal,at) {
    const date=new Date(at);
    date.setHours(12,0,0,0);
    let count=0;
    for (;;) {
      date.setDate(date.getDate()-1);
      if (!Object.hasOwn(journal,"daily:"+localDay(date)+":60")) return count;
      count++;
    }
  }
  function daily(state,extraMs=0,at=Date.now()) {
    const day=localDay(at), goal=dailySteps.at(-1).minutes*60000;
    const prior=previousDays(state.journal,at);
    const steps=dailySteps.map(({minutes,gold})=>{
      const key="daily:"+day+":"+minutes;
      const paid=Object.hasOwn(state.journal,key);
      const reward=gold+(minutes===60?streakBonus(prior):0);
      return {minutes,gold:paid?state.journal[key]:reward,key,paid};
    });
    const earned=steps.reduce((sum,s)=>sum+(s.paid?s.gold:0),0);
    let confirmed=0;
    const complete=steps.at(-1).paid;
    const streak=prior+Number(complete);
    const total=steps.reduce((sum,s)=>sum+s.gold,0);
    const tomorrow=dailyBase+streakBonus(prior+1);
    if (!complete) {
      const seen=new Set();
      for (const chapter of [state.challenge,...state.log,...state.trash]) {
        if (!chapter?.quest || chapter.practice || seen.has(chapter.quest.id)) continue;
        seen.add(chapter.quest.id);
        for (const session of chapter.quest.sessions || []) {
          if (session.day!==day || !(session.seconds>0) || !Number.isFinite(session.seconds)) continue;
          confirmed+=Math.round(session.seconds*1000);
        }
        if (confirmed>=goal) break;
      }
    }
    // Already paid checkpoints survive a history cleanup or a merged save.
    for (const s of steps) if (s.paid) confirmed=Math.max(confirmed,s.minutes*60000);
    const pending=Number.isSafeInteger(extraMs) && extraMs>0 && state.challenge?.quest &&
      !state.challenge.practice ? extraMs : 0;
    const progress=Math.min(goal,confirmed+pending);
    const due=steps.filter(s=>pending && !s.paid && progress>=s.minutes*60000)
      .map(s=>({...s,offsetMs:Math.max(0,s.minutes*60000-confirmed)}));
    return {day,goal,steps,earned,total,complete,streak,tomorrow,progress,due,
      bonus:due.reduce((sum,s)=>sum+s.gold,0)};
  }
  function dailyCredit(id,n) {
    const match=/^daily:(\d{4}-\d{2}-\d{2}):(\d+)$/.exec(id);
    return match && localDay(Date.parse(match[1]+"T12:00:00"))===match[1] &&
      dailySteps.some(s=>String(s.minutes)===match[2] && (s.gold===n ||
        (s.minutes===60 && Number.isSafeInteger(n) && n>s.gold &&
          n<=s.gold+streakBonus(streakCap-1) && (n-s.gold)%streakStep===0)));
  }
  function clean(raw) {
    const ledger = Object.create(null);
    for(const [id,n] of Object.entries(raw||{})) {
      if(/^[a-f0-9-]{36}$/.test(id) && Number.isSafeInteger(n)) ledger[id]=n;
      else if (/^round:[a-zA-Z0-9_-]{1,80}$/.test(id) &&
        (Number.isSafeInteger(n) || (kenoId(id.slice(6)) && validTenths(n)))) ledger[id]=n;
      else if (id.startsWith("daily:") && dailyCredit(id,n)) ledger[id]=n;
      else if (id.startsWith("redeem:") && eligible(id.slice(7),"") && Number.isSafeInteger(n) && n>0) ledger[id]=n;
      else if (/^mark:[012]:[^|]+\|.+$/.test(id) && Number.isSafeInteger(n) && n>0) ledger[id]=n;
    }
    return ledger;
  }
  function addSession(q,id,duration,balance=earned(q),at=Date.now(),due=[]) {
    const ms=Math.round(duration*1000);
    if (q.sessions.some(s=>s.id===id) || !Number.isSafeInteger(ms) || ms<1) return false;
    Object.assign(q,project(q,balance,ms,due));
    q.sessions.push({id,seconds:ms/1000,at,day:localDay(at)});
    return true;
  }
  function terms(q,balance) {
    const gap=Math.max(0,q.price*10-balance*10)/10;
    if (!gap) return {gap:0,needed:0};
    // Quest playtime still awards whole Gold, even with a fractional wallet.
    let left=Math.ceil(gap)*UNIT-units(q)%UNIT, ms=0;
    for (const part of intervals(q,balance)) {
      const delta=Math.min(left,part.limit);
      ms+=delta*60/part.rate;
      left-=delta;
      if (left<=0) break;
    }
    return {gap,needed:Math.ceil(ms/1000)};
  }
  return {UNIT,dailySteps,dailyBase,dailyTotal,streakStep,streakCap,localDay,daily,validHours,cleanEstimates,reprice,units,intervals,project,roundResult,cleanWagers,casinoStats,redemption,settledGold,mastery,setIndex,eligible,ratings,valuation,quote,create,freshPool,clock,seconds,playGold,earned,legacyCredit,snapshot,elapsed,valid,clean,addSession,terms};
})();
if (typeof module!=="undefined") module.exports=QuestLoop;
