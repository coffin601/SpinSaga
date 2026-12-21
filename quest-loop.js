// Each entry describes the original single-player edition in the local catalog.
// Difficulty is a design estimate (1-5), not a change to the mastery standard.
const QuestLoop = (() => {
  const routes = new Map();
  function route(key,hours,difficulty,...goals) {
    routes.set(key,{hours,difficulty,goals});
  }
  route("snes|Super Mario World",9,2,
    "Clear all four Switch Palaces.",
    "Open all five Star Roads and complete the eight Special Zone stages.",
    "Finish every normal and secret exit until the file shows 96.",
    "Defeat Bowser and rescue the princess.");
  route("3ds|Super Mario 3D Land",24,4,
    "Finish every regular course through World 8, including the final castle.",
    "Clear Special 8 and beat the final World 8 castle again.",
    "Collect all 285 course Star Medals.",
    "Earn a gold flag on every course with a flagpole.",
    "Clear every regular and Special course as both Mario and Luigi.",
    "Verify all five file stars and clear Special 8-Crown with both brothers.");
  route("nes|Kirby's Adventure",6,2,
    "Find every hidden switch until all level doors show completion.",
    "Reassemble the Star Rod and defeat Nightmare.",
    "Reach 100% on the normal save and unlock Extra Game.");
  route("nes|Mega Man 2",4,3,
    "Complete all eight Robot Master stages on Difficult.",
    "Collect all eight weapons and Items 1, 2 and 3.",
    "Clear the fortress, including the eight rematches, and defeat the Alien.");
  route("snes|Super Metroid",10,3,
    "Collect all 14 Energy Tanks and four Reserve Tanks.",
    "Reach 230 missiles, 50 super missiles and 50 power bombs.",
    "Collect every suit, beam and movement upgrade, including Spring Ball and X-Ray Scope.",
    "Escape Zebes and see 100% item collection in the ending.");
  route("snes|Mega Man X",6,3,
    "Defeat all eight Mavericks and obtain their weapons.",
    "Collect eight Heart Tanks and four Sub Tanks.",
    "Install all four armor parts and learn the Hadouken.",
    "Defeat Sigma and finish the game.");
  route("n64|Super Mario 64",18,3,
    "Earn the six mission stars in all 15 courses.",
    "Collect the 100-coin star in each of the 15 courses.",
    "Find all 15 castle secret stars, bringing the file to 120.",
    "Beat Bowser in the Sky and see the ending.");
  route("ds|Super Mario 64 DS",24,3,
    "Rescue Mario, Luigi and Wario.",
    "Earn all seven mission stars and the 100-coin star in each of 15 courses.",
    "Find all 30 castle secret stars for a total of 150.",
    "Unlock every minigame by catching the rabbits and rescuing the characters.",
    "Defeat Bowser in the Sky.");
  route("gamecube|Super Mario Sunshine",23,4,
    "Find every Shine in the seven courses, including secret and 100-coin Shines.",
    "Collect all 240 Blue Coins and exchange them for 24 Shines.",
    "Collect the airport and plaza Shines and defeat Bowser on Corona Mountain.",
    "Verify all 120 Shine Sprites on the file.");
  route("wii|Super Mario Galaxy",38,4,
    "Collect 120 Power Stars as Mario and beat Bowser again.",
    "Collect 120 Power Stars as Luigi and beat Bowser again.",
    "Collect the Grand Finale Galaxy star as Mario.",
    "Collect the Grand Finale Galaxy star as Luigi for 121 stars on each file.");
  route("wii-u|New Super Mario Bros. U",22,4,
    "Clear every course through Peach's Castle and defeat Bowser.",
    "Collect every Star Coin through Peach's Castle.",
    "Clear Superstar Road including Follow That Shell! and get every Star Coin.",
    "Find every normal and secret exit.",
    "Catch Nabbit in all seven worlds and verify five save stars.");
  route("wii-u|Super Mario 3D World",34,4,
    "Finish the Great Tower of Bowser Land.",
    "Collect every Green Star, including World Crown.",
    "Get a gold flag at every Goal Pole.",
    "Clear each applicable level as Mario, Luigi, Peach, Toad and Rosalina.",
    "Collect every stamp, including the character stamps. Verify five file stars.");
  route("game-boy|Kirby's Dream Land",2,2,
    "Clear all five stages and defeat King Dedede on Normal.",
    "Unlock Extra Game using the title-screen code shown at the ending.",
    "Beat all five stages and King Dedede in Extra Game.");
  route("game-boy-color|Wario Land 3",15,3,
    "Open the grey, red, green and blue treasure chests in all 25 stages.",
    "Collect all 100 treasures.",
    "Collect all eight music coins in each stage.",
    "Defeat Rudy the Clown and see the ending.");
  route("game-boy-advance|Metroid Fusion",8,3,
    "Find all 20 Energy Tanks.",
    "Find all 48 Missile Tanks.",
    "Find all 32 Power Bomb Tanks.",
    "Defeat the Omega Metroid, escape and verify the 100% item screen.");
  route("ps1|Spyro the Dragon",10,2,
    "Free all 80 dragons.",
    "Recover all 12 stolen eggs.",
    "Collect all 12,000 gems in the main worlds and defeat Gnasty Gnorc.",
    "Finish Gnasty's Loot for 14,000 gems and the 120% ending.");
  route("ps2|Jak and Daxter: The Precursor Legacy",12,2,
    "Free all 112 Scout Flies.",
    "Collect all 2,000 Precursor Orbs.",
    "Obtain all 101 Power Cells.",
    "Defeat Gol and Maia and open the Precursor Door.");
  route("genesis|Sonic The Hedgehog",3,3,
    "Clear all six Special Stages and collect the six Chaos Emeralds in one run.",
    "Reach Final Zone on that run.",
    "Defeat Robotnik and see the good ending with all six emeralds.");
  route("psp|Mega Man: Maverick Hunter X",11,4,
    "Collect all eight Heart Tanks, four Sub Tanks and four armor parts as X.",
    "Learn the Hadouken and clear Sigma's fortress as X.",
    "Complete Vile's campaign with every Heart Tank, Sub Tank and all body upgrades.",
    "Unlock and watch The Day of Sigma.");
  route("dsiware|Shantae: Risky's Revenge",7,2,
    "Acquire the Monkey, Elephant and Mermaid transformations and their attack upgrades.",
    "Collect all Heart Holders and Magic Jams.",
    "Buy all permanent shop upgrades, including the spell upgrades.",
    "Defeat the final boss and verify 100% item collection on the results screen.");
  route("wiiware|World of Goo",18,4,
    "Complete every island in the four story chapters.",
    "Finish the Epilogue and see the ending.",
    "Meet the OCD target in every level that has one. No online tower score is required.");
  // Only new draws call quote. Economy 2 identifies the two-rate ledger format,
  // so older snapshots keep using their own rates, transition and rewards.
  function quote(hours,difficulty) {
    if (!Number.isFinite(hours) || hours<=0 || !Number.isInteger(difficulty) ||
        difficulty<1 || difficulty>5) throw new RangeError("Invalid Quest estimate");
    const rate=900, steadyRate=60;
    const commitmentPercent=20+2.5*difficulty;
    const targetMinutes=hours*60*commitmentPercent/100;
    // Snap down to whole Gold (four seconds each). The opening rate lasts
    // exactly until play alone pays the fee, even for fractional minutes.
    const price=Math.max(1,Math.floor(targetMinutes*rate/60));
    const openingSeconds=price*3600/rate;
    const marks=[1,2,3].map(percent=>Math.round(price*percent/100));
    const payout=Math.round(price*1.25);
    return {economy:2,hours,difficulty,commitmentPercent,price,payout,rate,steadyRate,
      openingSeconds,marks};
  }
  function create(g,version) {
    const game=g.platform+"|"+g.title;
    const {hours,difficulty,goals}=routes.get(game);
    return {id:crypto.randomUUID(),game,version,goals:goals.slice(),checks:{},sessions:[],
      timer:null,first:"",verdict:"",...quote(hours,difficulty),collected:[0,0,0]};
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
  const seconds = q => q.sessions.reduce((s,a)=>s+a.seconds,0);
  // Round once on cumulative time, including across the rate change. A pause or
  // splitting a session must not change a single Gold of the total.
  function playGold(q,time) {
    const opening=q.economy===2 ? Math.min(time,q.openingSeconds) : time;
    return Math.floor((opening*q.rate+(time-opening)*(q.steadyRate||0))/3600);
  }
  const earned=q=>playGold(q,seconds(q));
  const bonus=q=>(q.collected||[]).reduce((sum,n)=>sum+n,0);
  const markKey=(q,i)=>"mark:"+i+":"+q.game;
  function milestones(q,record,journal) {
    if (q.economy!==2) return [];
    const n=record?count(record):0;
    return q.marks.map((value,i)=>{
      const key=markKey(q,i), threshold=record?Math.ceil(record.goals.length*(i+1)/4):null;
      return {key,i,value,percent:(i+1)*25,paid:journal[key]||0,
        remaining:threshold===null?null:Math.max(0,threshold-n)};
    });
  }
  // One key per game and threshold, independent of Chapter and API response.
  // Journal and quest must be the pending copies from the same save transaction.
  function award(q,record,journal) {
    let amount=0;
    for (const m of milestones(q,record,journal)) {
      if (m.paid || m.remaining!==0) continue;
      journal[m.key]=m.value;
      q.collected[m.i]=m.value;
      amount+=m.value;
    }
    return amount;
  }
  const elapsed = t => t ? t.ms + (t.start ? Math.max(0,Date.now()-t.start) : 0) : 0;
  const count = q => q.goals.filter((_,i)=>q.checks[i]).length;
  const complete = q => count(q) === q.goals.length;
  // A missing API connection never invalidates a playable quest. Only a broken
  // snapshot or a version explicitly withdrawn for impossible goals can void it.
  const withdrawn = new Set();
  const eligible=(key,version)=>routes.has(key) && !withdrawn.has(key+"|"+version);
  function valid(q) {
    if (q.economy===2 && (!q.game || !Number.isSafeInteger(q.openingSeconds) || q.openingSeconds<=0 ||
        !Number.isSafeInteger(q.steadyRate) || q.steadyRate<=0 ||
        ![q.marks,q.collected].every(a=>Array.isArray(a) && a.length===3 && a.every(v=>Number.isSafeInteger(v)&&v>=0)))) return false;
    return !!q.version && !withdrawn.has(q.game+"|"+q.version) && Array.isArray(q.goals) &&
      q.goals.length>1 && q.goals.every(g=>typeof g==="string" && g.trim()) &&
      [q.rate,q.price,q.payout].every(n=>Number.isSafeInteger(n)&&n>0);
  }
  function clean(raw) {
    const ledger = Object.create(null);
    for(const [id,n] of Object.entries(raw||{})) {
      if(/^[a-f0-9-]{36}$/.test(id) && Number.isSafeInteger(n)) ledger[id]=n;
      else if (/^mark:[012]:[^|]+\|.+$/.test(id) && Number.isSafeInteger(n) && n>0) ledger[id]=n;
    }
    return ledger;
  }
  function addSession(q,id,duration) {
    if (q.sessions.some(s=>s.id===id) || !Number.isSafeInteger(duration) || duration<1) return false;
    q.sessions.push({id,seconds:duration,at:Date.now()});
    return true;
  }
  function terms(q,balance) {
    const gap=Math.max(0,q.price-balance);
    if (!gap) return {gap:0,needed:0};
    const t=seconds(q), target=playGold(q,t)+gap;
    const transition=q.economy===2 ? q.openingSeconds : Infinity;
    const opening=transition*q.rate;
    const total=target*3600<=opening ? Math.ceil(target*3600/q.rate)
      : transition+Math.ceil((target*3600-opening)/q.steadyRate);
    return {gap,needed:Math.max(0,total-t)};
  }
  return {eligible,routes,quote,create,freshPool,clock,seconds,playGold,earned,bonus,milestones,
    award,elapsed,count,complete,valid,clean,addSession,terms};
})();
if (typeof module!=="undefined") module.exports=QuestLoop;
