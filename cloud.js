/* Each identity has its own offline copy. Guest data stays in its original keys. */
const cloudIdentityKey="spin-saga.private.v1";
function readIdentity(){
  try{return JSON.parse(localStorage.getItem(cloudIdentityKey)||"null");}catch{return null;}
}
const cloudIdentity=sagaDemo?null:readIdentity();
const cloudScope=cloudIdentity?"spin-saga.private."+cloudIdentity.id+".":"";
function installCloud({get,apply,normalize,describe,merge,backup,esc,toast,canApply,applyLink}){
  const $=id=>document.getElementById(id);
  const dlg=$("save-dialog"), body=$("save-content"), trigger=$("save-open");
  const configured=!!(saveConfig.url && saveConfig.publishableKey);
  const sb=!sagaDemo && configured ? supabase.createClient(saveConfig.url,saveConfig.publishableKey,{auth:{flowType:"pkce"}}) : null;
  const active=cloudIdentity;
  const worker=active?.kind==="worker";
  const linkName="game-roullete:ra";
  const deviceKey=worker?linkKey(active.id).catch(()=>null):null;
  function linkChanged(){
    if(!worker)return;
    sagaStore.setItem("linkChange",crypto.randomUUID());
    touch();
  }
  async function syncLink(state){
    const previous=state?.connection;
    const stamp=sagaStore.getItem("linkChange");
    const local=read(linkName);
    const result={box:previous,stamp};
    if(!worker)return result;
    const key=await deviceKey;
    if(stamp||previous===undefined&&local?.k){
      if(!local?.k)result.box=null;
      else if(key)result.box=await protectLink(key,local);
      else result.warning="Sign out and back in with your password to sync RetroAchievements.";
    }else if(previous!==undefined){
      try{
        const restored=previous?await unlockLink(key,previous):null;
        if(stamp===sagaStore.getItem("linkChange")&&readIdentity()?.id===active.id&&
          (local?.u!==restored?.u||local?.k!==restored?.k))applyLink(restored);
      }catch{
        result.warning="Your progress is saved. Sign in again to unlock RetroAchievements, or relink after a password reset.";
      }
    }
    return result;
  }
  let stage=sb?"email":"login",email="",message="",recovery="",pending=null;
  let busy=false,saving=false,again=false,timer,status="Checking",last=0;
  const stringify=s=>JSON.stringify(normalize(s));
  const read=k=>JSON.parse(sagaStore.getItem(k)||"null");
  const save=(k,v)=>sagaStore.setItem(k,JSON.stringify(v));
  const button=(id,label,style="")=>`<button type="button" class="${style}" data-save="${id}">${label}</button>`;
  const field=(label,name,type,auto,extra="")=>`<label>${label}<input required name="${name}" type="${type}" autocomplete="${auto}" ${extra}></label>`;
  function paint(){
    trigger.querySelector("span").textContent=sagaDemo?"Test save":active?status:"Sign in";
    trigger.title=active?"Private save · "+status:"Keep your progress";
    trigger.dataset.status=status;
    if(!dlg.open)return;
    let title="Keep your progress",html="";
    if(sagaDemo){
      title="Test your save";
      html="<p>This demo stores a snapshot in this tab only.</p>"+button("snapshot","Save test progress","primary")+(read("sample")?button("restore","Restore test progress"):"");
    }else if(active){
      title=pending?"Choose your save":"Private cloud save";
      html='<p>'+esc(active.label)+' · '+esc(status)+'</p>';
      if(pending){
        html+='<p>Both saves have changes. A restore point will be kept on this device.</p><p><b>This device</b><br>'+esc(describe(pending.local))+'</p><p><b>Cloud save</b><br>'+esc(describe(pending.remote))+'</p>'+button("merge","Combine progress","primary")+button("cloud","Use cloud save")+button("device","Use this device");
      }else{
        html+='<p>'+(last?"Last synced "+esc(new Date(last).toLocaleString()):"Progress is stored on this device while your save connects.")+'</p>'+button("sync","Sync now","primary");
      }
      html+=button("out","Sign out");
    }else{
      html="<p>Pick up where you left off on any device. Your games, challenges, cat and settings travel with you. Password accounts also sync your RetroAchievements link encrypted with your password.</p>";
      if(stage==="email"){
        html+=button("google","Continue with Google")+field("Email","email","email","email")+'<button class="primary">Send a sign-in code</button>'+button("login","Use an existing Spin Saga password","link");
      }else if(stage==="verify"){
        html+='<p>Enter the code sent to '+esc(email)+'.</p>'+field("Email code","code","text","one-time-code",'inputmode="numeric" pattern="[0-9]{6,10}"')+'<button class="primary">Sign in</button>'+button("email","Use another email","link");
      }else{
        const reg=stage==="register",reset=stage==="recover";
        if(reg)title="Create a private save";
        if(reset)title="Recover your save";
        html+=field("Username","user","text","username",'maxlength="20"')+(reset?field("Recovery code","code","text","off"):"")+field(reset?"New password":"Password","pass","password",reg||reset?"new-password":"current-password",reg||reset?'minlength="10" maxlength="128" placeholder="At least 10 characters"':"")+'<button class="primary">'+(reg?"Create save":reset?"Reset password":"Sign in")+'</button>';
        if(reg||reset)html+=button("login","Back to sign in","link");
        else html+=(sb?button("email","Use Google or email","link"):button("register","Create a private save"))+button("recover","Forgot password?","link");
        if(location.hostname==="127.0.0.1"||location.hostname==="localhost")html+='<p class="fine">Password sign-in is available on the hosted site. Local preview supports guest play.</p>';
      }
      html+=button("close","Continue as guest","link");
    }
    if(recovery){
      title="Save your recovery code";
      html='<p>Keep this code somewhere safe. It lets you reset your password.</p><code>'+esc(recovery)+'</code>'+button("ack","I saved my code","primary");
    }
    body.innerHTML='<h2 id="save-title">'+title+'</h2>'+html+'<div role="status">'+esc(message)+'</div>';
    for(const b of body.querySelectorAll("button"))b.disabled=busy||saving;
  }
  function show(){if(!dlg.open)dlg.showModal();paint();}
  trigger.onclick=show;
  $("save-close").onclick=()=>{if(!recovery)dlg.close()};
  dlg.oncancel=e=>{if(recovery)e.preventDefault()};
  dlg.onkeydown=e=>e.stopPropagation();
  dlg.onclose=()=>{body.replaceChildren();if(status!=="Check link")message="";stage=sb?"email":"login"};
  async function request(path,payload,method){
    if(!worker && ["127.0.0.1","localhost"].includes(location.hostname)) throw Error("Use the hosted site for password sign-in, or continue as a guest.");
    const res=await fetch(saveConfig.worker+"/api/"+path,{method:method||(payload?"POST":"GET"),
      headers:{"Content-Type":"application/json",...(worker?{Authorization:"Bearer "+active.token}:{})},
      body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(15000)});
    const data=await res.json();
    if(!res.ok)throw Error(data.error||"Unable to connect. Try again.");
    return data;
  }
  let continuation;
  function enter(identity,creating=false){
    const prefix="spin-saga.private."+identity.id+".";
    if(!localStorage.getItem(prefix+"base")&&!localStorage.getItem(prefix+"game-roullete:v1")){
      localStorage.setItem(prefix+"incoming",JSON.stringify(get()));
      if(creating&&identity.kind==="worker"&&read(linkName)?.k&&!localStorage.getItem(prefix+linkName))
        localStorage.setItem(prefix+linkName,JSON.stringify(read(linkName)));
    }
    localStorage.setItem(cloudIdentityKey,JSON.stringify(identity));
    location.reload();
  }
  function enterSupabase(session){
    if(session)enter({kind:"supabase",id:"s-"+session.user.id,label:session.user.email||"Signed in"});
  }
  async function run(fn){
    if(busy||saving)return;
    busy=true;message="";
    for(const b of body.querySelectorAll("button"))b.disabled=true;
    try{await fn()}catch(e){message=e.message==="Failed to fetch"?"Could not reach cloud saves. Your local progress is safe.":e.message}
    finally{busy=false;paint()}
  }
  body.onsubmit=e=>{
    e.preventDefault();
    const input=Object.fromEntries(new FormData(body));
    run(async()=>{
      if(stage==="email"){
        email=input.email.trim();
        const {error}=await sb.auth.signInWithOtp({email});
        if(error)throw error;
        stage="verify";
      }else if(stage==="verify"){
        const {data,error}=await sb.auth.verifyOtp({email,token:input.code.trim(),type:"email"});
        if(error)throw error;
        enterSupabase(data.session);
      }else{
        const username=input.user.trim();
        if(stage==="recover"){
          const result=await request("recovery/use",{username,recoveryCode:input.code,newPassword:input.pass});
          recovery=result.recoveryCode;stage="login";message="Password reset. Sign in again.";show();return;
        }
        const result=await request(stage,{username,password:input.pass});
        const identity={kind:"worker",id:"w-"+result.profile.username,label:result.profile.username,token:result.token};
        await linkKey(identity.id,input.pass).catch(()=>null);
        if(result.recoveryCode){recovery=result.recoveryCode;continuation=()=>enter(identity,true);show();}
        else enter(identity);
      }
    });
  };
  async function cloud(write,revision){
    if(worker)return request("state",write?{state:write,expectedRevision:revision}:undefined,write?"PUT":"GET");
    if(!sb)throw Error("Cloud service unavailable.");
    const {data:{session}}=await sb.auth.getSession();
    if(!session||"s-"+session.user.id!==active.id)throw Error("Sign out and sign in again to reconnect.");
    const table=sb.from("saga_saves"),uid=session.user.id;
    let q=write?(revision?table.update({state:write,revision:revision+1}).eq("user_id",uid).eq("revision",revision):table.insert({user_id:uid,state:write,revision:1})):table;
    const {data,error}=await q.select("state,revision").eq("user_id",uid).maybeSingle();
    if(error)throw error;
    if(write&&!data)throw Error("Another device saved first. Retry sync.");
    return data||{state:null,revision:0};
  }
  function touch(){
    if(!active)return;
    if(saving){again=true;return}
    if(pending)return;
    status=navigator.onLine?"Saving":"Offline";paint();
    clearTimeout(timer);timer=setTimeout(()=>sync(),850);
  }
  async function sync(choice){
    if(!active||busy||saving||(pending&&!choice))return;
    if(!navigator.onLine){status="Offline";paint();return;}
    if(!canApply()){touch();return}
    saving=true;status="Saving";message="";paint();
    try{
      const row=await cloud();
      if(readIdentity()?.id!==active.id)return;
      if(!canApply()){again=true;return}
      const link=await syncLink(row.state);
      if(readIdentity()?.id!==active.id)return;
      if(!canApply()){again=true;return}
      const local=get(),remote=row.state&&normalize(row.state),base=read("base");
      const equal=(a,b)=>stringify(a)===stringify(b);
      let target=local;
      if(remote&&!equal(local,remote)){
        if(choice&&pending&&pending.revision===row.revision&&equal(pending.local,local)){
          target=choice==="device"?local:choice==="cloud"?remote:merge(base||{},local,remote);
          pending=null;
        }else if(base&&equal(local,base))target=remote;
        else if(!base&&isFresh(local))target=remote;
        else if(!base||!equal(base,remote)){
          pending={revision:row.revision,remote,local};
          status="Review";show();return;
        }
      }
      pending=null;
      if(!equal(target,local))apply(target,"Before restoring cloud progress");
      const next=get();
      if(!remote||!equal(next,remote)||link.box!==row.state?.connection){
        if(remote)backup("Previous cloud save",remote);
        await cloud({...next,connection:link.box},row.revision);
      }
      if(!link.warning&&link.stamp&&link.stamp===sagaStore.getItem("linkChange"))sagaStore.removeItem("linkChange");
      save("base",next);last=Date.now();status=link.warning?"Check link":"Saved";
      message=link.warning||"";
      if(!equal(next,get()))again=true;
    }catch(e){status=navigator.onLine?"Retry":"Offline";message=e.message+" Your progress stays on this device."}
    finally{saving=false;paint();if(again){again=false;touch()}}
  }
  function isFresh(s){
    const p=s.companion;
    const customized=p&&(p.name||p.hide||p.owned?.length||p.meals?.length||p.pending||
      Object.keys(p.events||{}).length||Object.keys(p.ra||{}).length||
      p.life?.lastStroke||p.life?.touched>p.life?.born||p.life?.trips?.length);
    return !customized&&!s.lastChapter&&!Object.keys(s.gold||{}).length&&!Object.keys(s.estimates||{}).length&&!Object.keys(s.journal||{}).length&&!s.challenge&&!s.log.length&&!s.saved.length&&!s.hidden.length&&!s.played.length&&!s.spinPools.length&&!s.recent.length&&!s.trash.length&&!s.packData.badges.length&&!s.packData.packs.length&&s.selected.length===17&&!s.sgdbBridge&&!Object.keys(s.rax.map).length&&!Object.keys(s.rax.skip).length&&!Object.keys(s.rax.noset).length&&s.controller!==false;
  }
  body.onclick=async e=>{
    const action=e.target.closest("[data-save]")?.dataset.save;
    if(!action)return;
    if(action==="close")return dlg.close();
    if(action==="ack"){recovery="";if(continuation)continuation();else paint();return;}
    if(action==="sync")return sync();
    if(action==="out"&&status==="Saving"&&!saving){
      clearTimeout(timer);await sync();
      if(pending||saving||status==="Saving")return;
    }
    if(["device","cloud","merge"].includes(action)){
      if(action==="device"&&!confirm("Replace your cloud save with this device’s progress?"))return;
      return sync(action);
    }
    run(async()=>{
      if(action==="snapshot"){save("sample",get());message="Test progress saved.";}
      else if(action==="restore"){apply(read("sample"),"Before test restore");message="Test progress restored.";}
      else if(action==="google"){
        const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}});
        if(error)throw error;
      }else if(action==="out"){
        if(!confirm("Return to guest play? Unsynced progress stays on this device for your next sign-in."))return;
        if(worker){try{await request("logout",{})}catch{if(!confirm("The service is unavailable. Sign out on this device only?"))return}}
        else if(sb){const {error}=await sb.auth.signOut({scope:"local"});if(error)throw error;}
        if(worker)await linkKey(active.id,null).catch(()=>{});
        localStorage.removeItem(cloudIdentityKey);location.reload();
      }else stage=action;
    });
  };
  if(!sagaDemo)window.addEventListener("storage",e=>{if(e.key===cloudIdentityKey)location.reload()});
  if(active){
    const incoming=read("incoming");
    if(incoming){apply(incoming,"Before copying guest progress");sagaStore.removeItem("incoming")}
    window.addEventListener("online",()=>sync());
    window.addEventListener("offline",()=>{status="Offline";paint()});
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync()});
    setInterval(()=>{if(!document.hidden)sync()},60000);
    sync();
  }else if(sb){
    sb.auth.getSession().then(({data,error})=>{
      if(error){message=error.message;show()}else if(data.session)enterSupabase(data.session);
    });
  }
  paint();
  return {touch,linkChanged};
}
/* A non-exportable device key unlocks only this account's linked service.
   The encrypted link travels separately from progress and backup exports. */
async function linkKey(id, password) {
  const enc = new TextEncoder();
  let key;
  if (password) {
    const material = await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
    key = await crypto.subtle.deriveKey({
      name:"PBKDF2",hash:"SHA-256",iterations:600000,
      salt:enc.encode("SpinSaga/RetroAchievements/v1/"+id)
    },material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  }
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open("spin-saga-links",1);
    open.onupgradeneeded=()=>open.result.createObjectStore("keys");
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction("keys",password===undefined?"readonly":"readwrite");
      const store=tx.objectStore("keys");
      const op=key?store.put(key,id):password===null?store.delete(id):store.get(id);
      tx.oncomplete=()=>{db.close();resolve(key||op.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
async function protectLink(key,account){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=new TextEncoder().encode(JSON.stringify({u:account.u,k:account.k}));
  const sealed=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,data);
  return {v:1,iv:Array.from(iv),data:btoa(String.fromCharCode(...new Uint8Array(sealed)))};
}
async function unlockLink(key,box){
  if(box.v!==1||!Array.isArray(box.iv)||box.iv.length!==12||typeof box.data!=="string"||box.data.length>8192)throw Error("Invalid connection");
  const bytes=Uint8Array.from(atob(box.data),c=>c.charCodeAt(0));
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(box.iv)},key,bytes);
  const result=JSON.parse(new TextDecoder().decode(plain));
  if(typeof result.u!=="string"||!result.u||typeof result.k!=="string"||!result.k)throw Error("Invalid connection");
  return result;
}
