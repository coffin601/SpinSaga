/* Timelines are absolute milliseconds from the action, not cumulative timeouts.
   The two paw contacts at 690 and 1270 ms are shared with the sound score. */
function kittenPlayer(cat){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const clips={
    idle:[[0,0]],
    eat:[[0,0],[120,1],[210,8],[340,16],[470,9],[590,17],[700,18],[830,10],[1000,19]],
    groom:[[0,0],[150,1],[270,2],[400,8],[570,16],[740,9],[920,17],[1160,9],[1380,17],[1660,9],[1840,17],[2100,9],[2350,16],[2600,8],[2820,2],[3050,1],[3240,0]],
    blink:[[0,1],[66,2],[164,1],[240,0]],
    look:[[0,0],[210,12],[340,4],[1500,12],[1660,0]],
    pet:[[0,0],[72,1],[156,2],[340,3],[1110,2],[1280,1],[1400,0]],
    sleep:[[0,0],[170,1],[320,8],[428,6],[975,8],[1100,2],[1260,8],[1380,16],[1470,9],[1540,17],[1610,18],[1685,10],[1790,19],[1980,11],[2270,7]],
    wake:[[0,7],[160,11],[265,19],[340,10],[430,18],[520,17],[600,9],[680,16],[780,8],[925,1],[1120,12],[1320,0]],
    play:[[0,0],[100,12],[190,4],[345,20],[428,21],[505,13],[580,14],[640,22],[690,23],[755,15],[827,5],[940,22],[1050,14],[1190,22],[1270,23],[1340,15],[1410,5],[1530,14],[1660,13],[1730,21],[1810,20],[1890,4],[2070,12],[2200,0]],
    win:[[0,0],[100,12],[205,4],[290,20],[375,21],[460,13],[540,21],[615,20],[735,4],[1050,12],[1210,3],[2040,2],[2240,1],[2390,0]],
    yawn:[[0,0],[210,1],[360,8],[515,6],[1280,8],[1440,2],[1650,1],[1840,0]],
    surprise:[[0,0],[134,12],[260,4],[810,12],[1000,0]],
    doze:[[0,0],[290,1],[650,2],[900,8],[2010,2],[2200,1],[2440,0]]
  };
  const anchors=[[55,13],[55,13],[55,13],[54,12],[58,14],[40,37],[48,14],[40,54],[49,12],[46,22],[42,39],[39,48],[51,14],[44,37],[36,45],[33,46],[48,13],[45,22],[42,35],[38,46],[50,14],[44,37],[36,45],[33,46]];
  const mantle=cat.querySelector('.mantle'),body=cat.querySelector('.body');
  let active='idle',index=0,paused=true,clock=0,last=0,raf=0,frame=-1;
  const animations=new Map();
  function animate(key,node,keys,ms){
    animations.get(key)?.cancel();
    if(reduce.matches)return;
    const a=node.animate(keys,{duration:ms,easing:'linear'});
    animations.set(key,a);
    if(paused)a.pause();
  }
  function paint(f){
    if(frame===f)return;
    frame=f;
    const [x,y]=anchors[f];
    cat.style.setProperty('--cell',((f%4)*100/3)+'% '+(Math.floor(f/4)*20)+'%');
    cat.style.setProperty('--ax',x+'%');cat.style.setProperty('--ay',y+'%');
    cat.dataset.frame=f;
    const [cx,cy]=[[60,73],[60,73],[60,73],[60,73],[61,72],[45,109],[57,70],[0,0],[58,73],[53,88],[46,115],[0,0],[55,73],[46,93],[44,116],[44,116],[55,74],[52,89],[45,112],[44,116],[55,73],[46,93],[44,114],[45,116]][f];
    cat.style.setProperty('--pin-x',cx/112*100+'%');cat.style.setProperty('--pin-y',cy/141*100+'%');
    cat.dataset.seated=[0,1,2,3,4,6,8,12,16,20].includes(f)?'yes':'no';
  }
  // Offset, neck angle and nod height, in the local coordinate system of the clasp.
  const gestures={
    pet:[[0,0,0],[.21,-5,1.4],[.43,4,-1.4],[.72,6,.8],[1,0,0]],
    look:[[0,0,0],[.19,5,-1],[.29,-3,0],[.76,1,.6],[.92,-5,0],[1,0,0]],
    sleep:[[0,0,0],[.18,3,1.1],[.3,-4,-1.4],[.5,0,.3],[.61,-4,2],[.68,-6,4],[1,0,0]],
    wake:[[0,0,0],[.55,0,0],[.68,-3,-1],[.82,4,-1.2],[1,0,0]],
    surprise:[[0,0,0],[.15,-6,-1.8],[.48,3,0],[1,0,0]],
    play:[[0,0,0],[.11,4,-1],[.19,-5,2],[.26,0,0],[.81,0,0],[.9,5,-1],[1,0,0]],
    doze:[[0,0,0],[.47,-5,2],[.78,-4,1.4],[1,0,0]],
    yawn:[[0,0,0],[.2,3,1],[.46,-6,-2],[.8,2,1],[1,0,0]]
  };
  function tick(now){
    raf=0;
    if(paused||reduce.matches)return;
    clock+=Math.max(0,now-last);last=now;
    const track=clips[active];
    while(index+1<track.length&&clock>=track[index+1][0])index++;
    paint(track[index][1]);
    if(index+1<track.length)raf=requestAnimationFrame(tick);
  }
  function play(name){
    const waking=name==='wake'&&active==='sleep';
    active=clips[name]?name:({catch:'surprise'})[name]||'idle';
    // A tap halfway through settling reverses from the current drawing.
    index=waking?clips.wake.findIndex(([at,f])=>f===frame):0;
    if(index<0)index=frame===19?2:frame===6?6:8;
    clock=clips[active][index][0];last=performance.now();
    cancelAnimationFrame(raf);raf=0;
    animations.forEach(a=>a.cancel());animations.clear();
    if(reduce.matches){paint(({sleep:7,eat:19,groom:17,play:5,win:4,pet:3,surprise:4})[active]??0);return}
    const keys=gestures[active];
    if(keys)animate('neck',mantle,keys.map(([offset,angle,y])=>({offset,rotate:angle+'deg',translate:'0 '+y+'%',easing:'cubic-bezier(.36,0,.34,1)'})),clips[active].at(-1)[0]);
    paint(clips[active][index][1]);
    if(!paused&&clips[active].length>1)raf=requestAnimationFrame(tick);
  }
  reduce.addEventListener('change',()=>play(active));
  return {play,pause(value){
    if(paused===value)return;
    paused=value;
    animations.forEach(a=>{if(a.playState!=='finished')value?a.pause():a.play()});
    if(value){cancelAnimationFrame(raf);raf=0}
    else if(!reduce.matches){last=performance.now();raf=requestAnimationFrame(tick)}
  }};
}

function mountFamiliar({save,art,game}){
  const F=Familiar,$=id=>document.getElementById(id);
  let p=F.fresh();
  try{const raw=sagaStore.getItem('familiar.v1');if(raw)p=F.clean(JSON.parse(raw))}catch{}
  const dock=document.createElement('aside'),room=document.createElement('dialog');
  dock.className='fam-dock';
  dock.innerHTML='<div id="fam-perch"></div><div class="fam-copy"><small>QUEST GUIDE</small><strong id="fam-title"></strong><span id="fam-note" aria-live="polite"></span></div><button type="button" id="fam-open">Visit</button>';
  room.id='fam-room';room.setAttribute('aria-labelledby','fam-name');
  room.innerHTML=`<header><div><h2 id="fam-name"></h2><span id="fam-activity"></span></div>
    <button id="fam-close" aria-label="Close room">×</button></header>
    <div class="fam-layout"><div class="fam-window"><div id="fam-scene"><div id="fam-stage"></div>
    <div id="guide-line" role="status"></div></div></div>
    <div class="guide-foot"><div><strong id="guide-place"></strong><span id="guide-record"></span></div>
    <button id="guide-settings" aria-expanded="false" aria-controls="guide-options">Settings</button></div>
    <div id="guide-options" hidden><form id="fam-form"><input id="fam-input" aria-label="Guide name" maxlength="24" placeholder="Name your guide" required><button>Save</button></form>
    <div><button id="fam-audio"></button><input aria-label="Volume" id="fam-volume" type="range" min="0" max="100"></div><a href="https://elevenlabs.io/sound-effects" target="_blank" rel="noopener" style="font:12px system-ui;color:#ded0ef">Sound effects by ElevenLabs ↗</a></div></div>`;
  document.body.append(room);
  const entry=document.createElement('button');
  entry.id='fam-entry';entry.textContent='Visit your quest guide';
  $('more-title').closest('header').after(entry);
  const cat=document.createElement('button');
  cat.id='fam-cat';cat.type='button';cat.innerHTML=art;
  dock.querySelector('#fam-perch').append(cat);
  const homes=['spin','challenge','games','achievements'].map(id=>$('view-'+id));
  const painted=kittenPlayer(cat),fx=familiarSound($('fam-audio'),$('fam-volume'));
  let player=painted,pose='idle',until=0,next=0,activity=Date.now(),petAt=0,visible=true,message='',expires=0,view;
  const pick=list=>list[Math.floor(Math.random()*list.length)];
  const name=()=>p.name||'Vesper';
  const places=['Attic','Cottage','Townhouse','Estate','Sky Castle'];
  const milestones=[0,1,5,15,40];
  function line(){
    const title=game();
    if(pose==='sleep')return 'Zzz… five more minutes.';
    if(Date.now()<expires)return message;
    if(view===homes[2])return 'Which of these would you take through the portal again?';
    if(view===homes[3])return 'Show me the one you worked hardest for.';
    if(title){
      if(view===homes[1]){
        const ideas=['Try your next unlock without a walkthrough.','Pick the strangest achievement name and chase it first.','Can you earn two achievements in one sitting?','Go after the highest-point achievement you have left.'];
        return 'Optional challenge · '+ideas[Array.from(title).reduce((sum,c)=>sum+c.codePointAt(0),0)%ideas.length];
      }
      return 'Our quest is '+title+'. Let’s go for 100%.';
    }
    return view===homes[1]?'Spin for a quest or pick your own. I’ll come along.':'Pick your consoles. I’ll see where the portal takes us.';
  }
  function speak(){
    const text=line();
    for(const el of [dock.querySelector('#fam-note'),$('guide-line')])if(el.textContent!==text)el.textContent=text;
  }
  function draw(){
    const s=F.stats(p),home=Math.max(s.home,milestones.filter(n=>n<=s.clears).length-1);
    room.dataset.home=home;
    dock.querySelector('#fam-title').textContent=$('fam-name').textContent=name();
    cat.setAttribute('aria-label','Pet '+name());
    $('fam-activity').textContent='Quest guide · '+s.clears+' mastered';
    $('guide-place').textContent=places[home];
    $('guide-record').textContent=home<4?places[home+1]+' at '+milestones[home+1]+' mastered quest'+(home?'s':''):'All rooms unlocked';
    speak();
  }
  function play(key,duration=0){
    pose=key;cat.dataset.pose=key;player.play(key);
    until=duration?Date.now()+duration:Infinity;
    next=Date.now()+13000+Math.random()*24000;
  }
  function say(text,key='look',ms=7400){
    activity=Date.now();message=text;expires=activity+ms;
    play(key,key==='pet'?1550:2550);speak();
  }
  function pause(){player.pause(document.hidden||!visible)}
  function move(){
    const target=homes.find(h=>!h.hidden);
    if(target!==view){view=target;if(pose!=='win')expires=0}
    dock.hidden=!target;
    if(target===homes[0])$('card').before(dock);
    else if(target)target.querySelector('header').after(dock);
    const perch=room.open?$('fam-stage'):dock.querySelector('#fam-perch');
    if(cat.parentNode!==perch)perch.append(cat);
    speak();
  }
  const observer=new MutationObserver(move);
  homes.forEach(h=>observer.observe(h,{attributes:true,attributeFilter:['hidden']}));
  draw();move();play('idle');pause();
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;pause()}).observe(cat);
  function use(playerNext){player.pause(true);player=playerNext;player.play(pose);pause()}
  if(typeof familiarRig==='function')familiarRig(cat,()=>use(painted)).then(use).catch(()=>use(painted));
  function wake(){
    activity=Date.now();
    if(pose==='sleep')say('You’re back! Did we pick a game yet?','wake');
  }
  for(const event of ['pointerdown','keydown','pointermove','scroll'])document.addEventListener(event,wake,{passive:true});
  document.addEventListener('visibilitychange',()=>{pause();if(!document.hidden&&Date.now()-activity>180000)say('There you are. Ready for another adventure?','wake')});
  cat.onpointermove=e=>{const r=cat.getBoundingClientRect();player.track?.(((e.clientX-r.left)/r.width-.5)*.8)};
  cat.onpointerleave=()=>player.track?.(0);
  cat.onclick=()=>{
    if(Date.now()<petAt||pose==='win')return;
    petAt=Date.now()+45000;say(pick(['Prrrr…','One more spin and then a nap?','I suppose you’ve earned a purr.']),'pet',4000);fx.play('purr');
  };
  setInterval(()=>{
    if(document.hidden)return;
    const now=Date.now();
    if(now-activity>180000){if(pose!=='sleep')play('sleep')}
    else if(now>=until){play('idle')}
    else if(visible&&pose==='idle'&&now>next){
      const key=pick(['look','groom','yawn','play','look','surprise']);
      play(key,key==='groom'?3400:2500);
    }
    speak();
  },650);
  function commit(sync=true){
    p.last=Date.now();
    try{sagaStore.setItem('familiar.v1',JSON.stringify(p));if(sync)save()}catch{}
    draw();
  }
  entry.onclick=dock.querySelector('#fam-open').onclick=()=>{room.showModal();move();draw()};
  $('fam-close').onclick=()=>room.close();
  room.onclose=()=>{fx.stop();$('guide-options').hidden=true;$('guide-settings').setAttribute('aria-expanded','false');move()};
  $('guide-settings').onclick=()=>{
    const el=$('guide-options');el.hidden=!el.hidden;$('fam-input').value=name();
    $('guide-settings').setAttribute('aria-expanded',String(!el.hidden));
  };
  $('fam-form').onsubmit=e=>{e.preventDefault();p.name=$('fam-input').value.trim().slice(0,24);commit();$('guide-settings').click()};
  const params=new URLSearchParams(location.search);
  if(params.get('room')==='1')entry.click();
  window.addEventListener('storage',e=>{
    if(!sagaDemo&&e.key===cloudScope+'familiar.v1'&&e.newValue){
      try{p=F.merge(p,JSON.parse(e.newValue));draw()}catch{}
    }
  });
  return {
    spin(){fx.play('portal');say(pick(['Let’s see where fate takes us…','I felt the portal stir. Here we go!','Paws crossed…']),'look')},
    pick(title){fx.play('star');say(title+'! '+pick(['Give it one level.','Let’s see what’s hiding in there.','I had a feeling about this one.']),'surprise',16000)},
    abandon(){say('We’ll call that a scouting trip.','look')},
    quest(type,key){
      if(F.record(p,type,key))commit();
      if(type==='start'){fx.play('quest');say('Your quest is '+game()+'. Bring me that 100%!','surprise',16000);}
      else{say(pick(['You did it! I knew you would. Mostly.','Every last achievement! That’s my hero.','Another world conquered. I’m impressed.']),'win');fx.play('victory')}
    },
    achievements(list,silent=false){
      const count=F.achievements(p,list);
      if(count){commit();if(!silent){say(count===1?'An achievement! I saw that.':count+' achievements unlocked! Look at you go.','win');fx.play('star')}}
    },
    history(entries){
      let changed=false;
      for(const [key,t] of entries)if(Number.isSafeInteger(t)&&t>0&&!p.events['complete:'+key]){
        p.events['complete:'+key]=t;changed=true;
      }
      if(changed)commit(false);
    },
    read:()=>p.last?F.clean(p):null,
    apply(raw){if(raw?.v===1){p=F.clean(raw);try{sagaStore.setItem('familiar.v1',JSON.stringify(p))}catch{}draw()}}
  };
}
