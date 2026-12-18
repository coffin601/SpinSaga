/* The demo is opt-in, tab-local and never uses the normal storage keys. */
const sagaDemo = new URLSearchParams(location.search).get("demo") === "1";
const sagaStore = (() => {
  const prefix = "spin-saga.demo.v1.";
  const memory = new Map();
  let storage;
  try { storage = sagaDemo ? window.sessionStorage : window.localStorage; }
  catch (_) { /* Demo can still run without persistent storage. */ }
  const key = k => (sagaDemo ? prefix : "") + k;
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
    ? '<h2>Demo mode</h2><p>Test challenges, packs, and profile edits in this tab. All achievements, player profiles, and cloud saves are simulated. Your regular save stays separate.</p><div class="demo-buttons"><button class="btn-soft" id="reset-demo">Reset demo</button><a class="btn-soft">Exit demo</a></div>'
    : '<h2>Try demo mode</h2><p>Test challenges, unlock achievements, and open packs with a sample player. No account or linked services needed.</p><a class="btn-soft">Enter demo</a>';
  entry.querySelector("a").href=dest.href;
  document.querySelector(".atelier").after(entry);
  if (!sagaDemo) return;
  document.title="Spin Saga · Demo";
  const bar=document.createElement("div");
  bar.className="demo-strip";
  bar.innerHTML='<strong>Demo mode</strong><span>Local test data</span><button type="button" data-go="achievements">Packs</button><button type="button" data-go="profile">Player</button><a>Exit demo</a>';
  bar.querySelector("a").href=dest.href;
  document.querySelector(".top").after(bar);
  document.querySelector("#reset-demo").onclick=()=>{
    if (confirm("Reset this tab’s demo progress and reload the sample player? Your normal save will stay untouched.")) {
      sagaStore.resetDemo();location.reload();
    }
  };
  for (const id of ["artwork-details","sync-details","account-service-details","dev-panel"]) {
    const section=document.getElementById(id)?.closest(".panel");
    if(section) section.hidden=true;
  }
  const note=document.querySelector("#backup-details .list-note");
  if(note) note.textContent="Export or restore test progress in demo mode. Normal backups are kept separate.";
  const title=document.querySelector("#profile-title");
  title.textContent="Demo player";
  title.nextElementSibling.textContent="Try a profile, badge showcase, and simulated cloud save on this device.";
  document.querySelector("#nav [data-go=profile] .tab-label").textContent="Profile";
  document.querySelector("#nav [data-go=profile]").setAttribute("aria-label","Profile");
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
function demoPlayer(root,badges,esc,badgeArt,format,save,storeKey,toast) {
  const sample=JSON.parse(sagaStore.getItem("player")||'null') || {name:"Night Rider",bio:"Collecting my favorite classics.",visibility:"private"};
  const snapshot=JSON.parse(sagaStore.getItem("snapshot")||"null");
  const gallery=badges.map(b=>'<div class="account-badge-item">'+badgeArt(b,false)+'<strong>'+esc(b.title)+'</strong></div>').join("");
  root.innerHTML='<section class="account-panel"><span class="account-eyebrow">SAMPLE PROFILE · @demo</span><h2>'+esc(sample.name)+'</h2><p>'+esc(sample.bio)+'</p><div class="account-badge-display">'+gallery+'</div><button class="btn-soft" data-go="achievements">Manage badges</button></section>'+
    '<section class="account-panel"><h2>Edit profile</h2><form id="demo-edit"><div class="account-field"><label for="test-name">Display name</label><input id="test-name" maxlength="28" required></div><div class="account-field"><label for="test-bio">Bio</label><textarea id="test-bio" maxlength="160"></textarea></div><div class="account-field"><label for="test-public">Visibility (simulated)</label><select id="test-public"><option value="private">Private</option><option value="public">Public</option></select></div><button class="btn-gold">Save profile</button></form></section>'+
    '<section class="account-panel"><h2>Simulated cloud save</h2><p>Save a test copy of your progress and profile in this tab. Nothing is uploaded. '+(snapshot?'Last saved '+esc(format(snapshot.time))+'.':'')+'</p><div class="demo-buttons"><button class="btn-soft" id="test-save">Save copy</button><button class="btn-soft" id="test-load" '+(snapshot?'':'disabled')+'>Restore copy</button></div></section>'+
    '<section class="account-panel"><h2>Player lookup</h2><p>Try @ember or @demo. Visibility only affects this preview.</p><form id="test-lookup"><div class="account-field"><label for="sample-name">Username</label><input id="sample-name" value="ember" maxlength="28"></div><button class="btn-soft">View profile</button></form><p role="status" id="sample-result"></p></section>';
  const ui=id=>root.querySelector("#"+id);
  ui("test-name").value=sample.name;ui("test-bio").value=sample.bio;ui("test-public").value=sample.visibility;
  function refresh(){demoPlayer(root,badges,esc,badgeArt,format,save,storeKey,toast);}
  ui("demo-edit").onsubmit=e=>{
    e.preventDefault();
    sagaStore.setItem("player",JSON.stringify({name:ui("test-name").value.trim()||"Night Rider",bio:ui("test-bio").value,visibility:ui("test-public").value}));
    refresh();toast("Demo profile saved");
  };
  ui("test-lookup").onsubmit=e=>{
    e.preventDefault();
    const name=ui("sample-name").value.trim().replace(/^@/,"").toLowerCase();
    ui("sample-result").textContent=name==="ember"?"Ember · @ember · Racing games and puzzle runs.":name==="demo"&&sample.visibility==="public"?sample.name+" · @demo · "+sample.bio:"No public demo profile found.";
  };
  ui("test-save").onclick=()=>{
    save();
    sagaStore.setItem("snapshot",JSON.stringify({time:Date.now(),player:sample,state:sagaStore.getItem(storeKey),progress:sagaStore.getItem("unlocks")}));
    refresh();toast("Demo copy saved locally");
  };
  ui("test-load").onclick=()=>{
    if (!snapshot||!confirm("Replace this tab’s demo progress with the saved copy?")) return;
    sagaStore.setItem(storeKey,snapshot.state);sagaStore.setItem("player",JSON.stringify(snapshot.player));
    sagaStore.setItem("unlocks",snapshot.progress||"{}");
    location.reload();
  };
}

