/* The demo is opt-in, tab-local and never uses the normal storage keys. */
const sagaDemo = new URLSearchParams(location.search).get("demo") === "1";
const sagaStore = (() => {
  const prefix = "spin-saga.demo.v1.";
  const memory = new Map();
  let storage;
  try { storage = sagaDemo ? window.sessionStorage : window.localStorage; }
  catch (_) { /* Demo can still run without persistent storage. */ }
  const key = k => (sagaDemo ? prefix : cloudScope) + k;
  return {
    getItem(k) { return storage ? storage.getItem(key(k)) : memory.get(key(k)) ?? null; },
    setItem(k,v) {
      if (storage) storage.setItem(key(k),v);
      else if (sagaDemo) memory.set(key(k),String(v));
      else throw Error("Browser storage unavailable");
    },
    removeItem(k) { if (storage) storage.removeItem(key(k)); else memory.delete(key(k)); },
    resetDemo() {
      if (!sagaDemo) return;
      memory.clear();
      if (storage) for (let i=storage.length-1;i>=0;i--) {
        const k=storage.key(i);
        if (k?.startsWith(prefix)) storage.removeItem(k);
      }
    }
  };
})();
if (sagaDemo) document.documentElement.dataset.demo="true";

function installDemoControls() {
  const dest = new URL(location.href);
  if (sagaDemo) dest.searchParams.delete("demo"); else dest.searchParams.set("demo","1");
  dest.hash="";
  const entry=document.createElement("section");
  entry.className="panel demo-entry";
  entry.innerHTML=sagaDemo
    ? '<h2>Demo mode</h2><p>Test challenges, packs, and saves in this tab. Achievements and cloud saves are simulated. Your regular save stays separate.</p><div class="demo-buttons"><button class="btn-soft" id="reset-demo">Reset demo</button><a class="btn-soft">Exit demo</a></div>'
    : '<h2>Try demo mode</h2><p>Test challenges, unlock achievements, and open packs with sample progress. No account or linked services needed.</p><a class="btn-soft">Enter demo</a>';
  entry.querySelector("a").href=dest.href;
  document.querySelector("#view-more .view-head").after(entry);
  if (!sagaDemo) return;
  document.title="Spin Saga · Demo";
  const bar=document.createElement("div");
  bar.className="demo-strip";
  bar.innerHTML='<strong>Demo mode</strong><span>Local test data</span><button type="button" data-go="achievements">Packs</button><a>Exit demo</a>';
  bar.querySelector("a").href=dest.href;
  document.querySelector(".top").after(bar);
  document.querySelector("#reset-demo").onclick=()=>{
    if (confirm("Reset this tab’s demo progress and reload sample progress? Your normal save will stay untouched.")) {
      sagaStore.resetDemo();location.reload();
    }
  };
  for (const id of ["artwork-details","sync-details","account-service-details","dev-panel"]) {
    const section=document.getElementById(id)?.closest(".panel");
    if(section) section.hidden=true;
  }
  const note=document.querySelector("#backup-details .list-note");
  if(note) note.textContent="Export or restore test progress in demo mode. Normal backups are kept separate.";
}
function demoSeed(S,games,keyOf,packIdFor) {
  const now=Date.now();
  const picks=["Super Mario World","Sonic the Hedgehog","Kirby's Adventure","Super Metroid","Chrono Trigger","F-Zero","Tetris","Donkey Kong Country"].map((title,i)=>games.find(g=>g.title===title)||games[200+i]);
  picks.slice(0,4).forEach((g,i)=>{
    const a=now-(i+1)*86400000, b=a+3600000, id=packIdFor(g.i,a);
    const reward={k:keyOf(g.i),id,title:g.title,platform:g.platform,earnedAt:b,sourceAt:a,rarity:["legendary","rare","uncommon","epic"][i]};
    S.log.push({i:g.i,a,b,m:"spun",s:"done",packId:id,r:9});
    S.packData[i<3?"packs":"badges"].push(reward);
    if(i===3) S.packData.equipped.push(id);
  });
  S.saved.add(picks[4].i);
  S.recent=picks.slice(4).map(g=>g.i);
  S.spinPools=[{id:"demo-pool-01",name:"Midnight classics",games:S.recent.map(keyOf),updatedAt:now}];
}
function demoSet(g,S) {
  const done=S.log.some(c=>c.i===g.i && c.s==="done");
  const n=done?4:Number(JSON.parse(sagaStore.getItem("unlocks")||"{}")[g.i]||1);
  const list=["Begin the journey","Find the hidden path","Conquer the tower","Defeat the final guardian"].map((title,i)=>({
    ID:g.i*10+i+1,Title:title,Description:"Demo objective "+(i+1)+" of 4",Points:(i+1)*5,
    DateEarned:i<n?"2026-01-01 12:00:00":null,DateEarnedHardcore:i<n?"2026-01-01 12:00:00":null
  }));
  return {s:"ok",id:g.i+1,title:g.title,total:list.length,got:n,hc:n,list};
}
