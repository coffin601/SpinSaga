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

function mountFamiliar({save,art}){
  const F=Familiar, $=id=>document.getElementById(id);
  let p=F.fresh();
  try{
    const raw=sagaStore.getItem('familiar.v1');
    if(raw)p=F.clean(JSON.parse(raw));
  }catch{ /* A missing or damaged companion record must not block the wheel. */ }
  const dock=document.createElement('aside'), room=document.createElement('dialog');
  dock.className='fam-dock';
  dock.innerHTML='<div id="fam-perch"></div><div class="fam-copy"><small>COMPANION</small><strong id="fam-title"></strong><span id="fam-note"></span></div><button type="button" id="fam-open">Visit room</button>';
  room.id='fam-room';room.setAttribute('aria-labelledby','fam-name');
  room.innerHTML=`
    <header>
      <div><h2 id="fam-name"></h2><span id="fam-activity"></span></div>
      <span id="fam-dust"></span>
      <button data-view="fam-prefs" aria-label="Settings" title="Settings"><svg viewBox="0 0 24 24"><path d="M2 7h6m5 0h9M2 17h10m5 0h5"/><circle cx="10" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg></button>
      <button id="fam-close" aria-label="Close room"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M5 19L19 5"/></svg></button>
    </header>
    <div class="fam-layout">
      <div class="fam-window">
        <div id="fam-scene"><span id="fam-away" hidden></span><div id="fam-stage"></div><div class="fam-ball"></div></div>
        <div class="fam-controls"><button id="fam-join" hidden>Join in</button></div>
      </div>
      <section id="fam-care">
        <div id="fam-alert" hidden><span id="fam-health"></span><button id="fam-remedy" hidden>Free remedy</button></div>
        <div class="fam-tools">
          <button id="fam-meals" aria-expanded="false" aria-controls="fam-serving">
            <svg viewBox="0 0 32 32"><path d="M3 15h26l-4 11H7zM6 15a4 4 0 0 1 5-5 5 5 0 0 1 10 0 4 4 0 0 1 5 5"/><path d="M14 20h4"/></svg>
            <span>Food<small id="fam-bowl"></small></span>
          </button>
          <button id="fam-water">
            <svg viewBox="0 0 32 32"><path d="M16 3C13 9 7 14 7 19a9 9 0 0 0 18 0c0-5-6-10-9-16Z"/><path d="M11 19q0 4 4 5"/></svg>
            <span>Water<small id="fam-drink"></small></span>
          </button>
          <button id="fam-market" data-view="fam-bazaar">
            <svg viewBox="0 0 32 32"><path d="M6 16v11h20V16M3 12l4-7h18l4 7M3 12a4.33 4.33 0 0 0 8.66 0 4.34 4.34 0 0 0 8.68 0A4.33 4.33 0 0 0 29 12ZM12 27v-7h8v7M12 12l1-7m7 7-1-7"/></svg><span>Shop</span>
          </button>
          <button data-view="fam-diary">
            <svg viewBox="0 0 32 32"><path d="M7 5h18v22H7q-3 0-3-3V8q0-3 3-3Zm-3 19q0-3 3-3h18M9 5v16M17 9l3 4-3 4-3-4z"/></svg><span>Journal</span>
          </button>
        </div>
        <div id="fam-serving" hidden><select id="fam-food" aria-label="Pantry"></select><button id="fam-serve"></button></div>
      </section>
      <div class="fam-side" hidden>
        <div class="fam-bar"><button id="fam-home" data-view="fam-care">‹ Room</button><strong id="fam-panel-name"></strong></div>
        <section id="fam-bazaar" hidden>
          <div class="fam-categories"><button data-shelf="fam-provisions" aria-pressed="true">Food</button><button data-shelf="fam-outfits" aria-pressed="false">Outfits</button><button data-shelf="fam-decor" aria-pressed="false">Extras</button></div>
          <div id="fam-provisions"><div id="fam-pantry"></div></div>
          <div id="fam-outfits" hidden></div>
          <div id="fam-decor" hidden><small id="fam-level"></small><div id="fam-shop"></div></div>
          <p id="fam-income"></p><button id="fam-trial" hidden></button>
        </section>
        <section id="fam-diary" hidden><h3>Outings &amp; finds</h3><div id="fam-trips"></div><h3>Life by the window</h3><div id="fam-notes"></div></section>
        <section id="fam-prefs" hidden><small id="fam-profile"></small><h3 id="fam-mood"></h3><form id="fam-form"><input id="fam-input" aria-label="Kitten name" maxlength="24" placeholder="Name your kitten" required><button>Save</button></form>
        <button id="fam-audio" type="button" aria-pressed="true">Sound on</button>
        <label>Volume <input id="fam-volume" type="range" min="0" max="100" step="1"></label><label><input id="fam-hide" type="checkbox"> Show only in this room</label>
        <p>Food and fresh water last a day. After two days without either, offer a meal, water and a free remedy.</p></section>
      </div>
    </div><span id="fam-reaction" role="status"></span>`;
  const palettes={ranger:-125,mage:-50,rose:55,regent:108};
  // Mask saturated blue-violet cloth so the warm eyes and gold clasp stay intact.
  const filters=Object.entries(palettes).map(([id,angle])=>`<filter id="cloth-${id}" color-interpolation-filters="sRGB">
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -5 5 0 -.42" result="mask"/>
    <feColorMatrix in="SourceGraphic" type="hueRotate" values="${angle}"/>
    <feComposite in2="mask" operator="in"/><feComposite in2="SourceGraphic" operator="over"/>
  </filter>`).join('');

  document.body.append(room,dock);
  document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+filters+'</defs></svg>');
  const cat=document.createElement('button');
  cat.id='fam-cat';cat.type='button';cat.setAttribute('aria-label','Offer your hand');cat.innerHTML=art;
  const bowl=cat.querySelector('.meal-dish');
  $('fam-stage').after(bowl);
  const painted=kittenPlayer(cat);
  let player=painted;
  function restorePaint(){
    player=painted;pose(status,Math.max(0,until-Date.now()));pause();
  }
  if(typeof familiarRig==='function')familiarRig(cat,restorePaint).then(rig=>{
    painted.pause(true);player=rig;player.play(status);pause();
  }).catch(e=>console.warn('Using painted kitten',e));
  const entry=document.createElement('button');
  entry.id='fam-entry';entry.textContent='Visit companion room';
  $('more-title').closest('header').after(entry);
  const homes=['view-spin','view-challenge','view-games'].map($);
  function move(){
    const home=homes.find(h=>!h.hidden);
    dock.hidden=!home||p.hide;
    if(home&&!p.hide){
      const anchor=home===homes[0]?$('pool-side-panel').previousElementSibling:home.querySelector('header');

      if(anchor!==dock&&anchor.nextElementSibling!==dock)anchor.after(dock);
    }
    const target=room.open?$('fam-stage'):$('fam-perch');
    if(cat.parentNode!==target)target.append(cat);
    // Keep one dish and one set of SVG gradients across both views.
    if(room.open){
      if(bowl.parentNode!==$('fam-scene'))target.after(bowl);
    }else if(bowl.parentNode!==cat)cat.append(bowl);
  }
  const observer=new MutationObserver(move);
  homes.forEach(h=>observer.observe(h,{attributes:true,attributeFilter:['hidden']}));
  const names={yarn:'Yarn catch',start:'First adventure',resume:'Returned to play',milestone:'Personal milestone',achievement:'Achievement',weekly:'Weekly quest',finish:'Game finished',complete:'100% completion'};
  let status='idle',until=0,visible=false,notice='',expires=0;
  const choose=arr=>arr[Math.floor(Math.random()*arr.length)];
  function pose(state,duration=0){
    player.play(state);status=state;until=duration?Date.now()+duration:Infinity;
    cat.dataset.pose=state;
    $('fam-scene').dataset.pose=state;
    describe();
  }
  function tell(msg){
    notice=msg;expires=Date.now()+5200;
    $('fam-reaction').textContent=msg;$('fam-note').textContent=msg;
  }
  function draw(){
    const s=F.stats(p);
    $('fam-title').textContent=(p.name||'Midnight kitten')+' · Lv. '+s.level;
    $('fam-name').textContent=p.name||'Midnight kitten';
    if(Date.now()>=expires)$('fam-note').textContent=summary(p.life,Date.now())+' · '+s.dust+' gold';
    $('fam-level').textContent='Companion level '+s.level;
    $('fam-dust').textContent=s.dust+' gold';
    $('fam-mood').textContent=p.life.sick?'Rest & recovery':s.label;
    $('fam-hide').checked=p.hide;

    cat.className=$('fam-scene').className=p.wear.join(' ');
    cat.classList.toggle('bonded',s.bond>=20);
    move();
    pause();
    carePanel(s);
    if(!room.open)return;
    const shop=$('fam-shop');
    $('fam-income').textContent=s.badges+' unlocks · '+s.clears+' challenges mastered. Earn 2 gold per RetroAchievements point when progress loads and 400 gold per new 100% challenge.';

    if(!shop.children.length)for(const [id,label] of F.catalog){
      const b=document.createElement('button');b.id='buy-'+id;
      b.onclick=()=>{if(F.shop(p,id)){fx.play('equip');tell(label+(p.wear.includes(id)?' equipped':' put away'));commit()}};
      if(id in palettes){
        b.className='fam-look '+id;
        b.innerHTML='<span class="fam-sample" aria-hidden="true"><i></i>'+cat.querySelector('.finery').outerHTML+'</span><strong>'+label+'</strong><span class="fam-price"></span><span class="fam-gate"></span>';
        $('fam-outfits').append(b);
      }else shop.append(b);
    }
    for(const item of F.catalog){
      const [id,label,cost,min,,goal,target]=item;
      const b=$('buy-'+id),own=p.owned.includes(id),locked=!F.unlocked(s,item);
      const action=own?p.wear.includes(id)?'Remove':'Equip':cost+' gold';
      if(id in palettes){
        b.querySelector('.fam-price').textContent=own||locked?action:'Buy · '+action;
        b.querySelector('.fam-gate').textContent=locked?s[goal]+'/'+target+(goal==='badges'?' RA unlocks':target===1?' challenge':' challenges'):own?'Owned':s.dust<cost?(cost-s.dust)+' gold short':'Ready to wear';
        b.classList.toggle('worn',p.wear.includes(id));
      }else b.textContent=label+' · '+(locked?'Unlock at Lv. '+min:action);
      b.disabled=!own&&(s.dust<cost||locked);
    }
  }
  function switchPanel(buttons,key,current){
    if(key==='view'){
      room.querySelector('.fam-window').inert=current!=='fam-care'&&matchMedia('(max-width:650px)').matches;
      $('fam-reaction').textContent='';
      const home=current==='fam-care';
      room.querySelector('.fam-side').hidden=home;
      $('fam-panel-name').textContent=({'fam-bazaar':'Shop','fam-diary':'Journal','fam-prefs':'Settings'})[current]||'';
      mealMenu(false);
      room.scrollTop=0;
    }
    for(const button of buttons){
      const selected=button.dataset[key]===current;
      button.setAttribute('aria-pressed',String(selected));
      const panel=$(button.dataset[key]);
      panel.hidden=!selected;
      if(selected)panel.scrollTop=0;
    }
  }
  function mealMenu(open){
    $('fam-serving').hidden=!open;
    $('fam-meals').setAttribute('aria-expanded',String(open));
  }
  room.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#fam-serving,#fam-meals'))mealMenu(false);
  });
  $('fam-meals').onclick=()=>mealMenu($('fam-serving').hidden);
  room.addEventListener('cancel',e=>{
    if(!$('fam-serving').hidden){e.preventDefault();mealMenu(false);$('fam-meals').focus()}
    else if($('fam-care').hidden){e.preventDefault();$('fam-home').click()}
  });
  const views=room.querySelectorAll('[data-view]'),shelves=room.querySelectorAll('[data-shelf]');
  for(const b of views)b.onclick=()=>{
    switchPanel(views,'view',b.dataset.view);
    if(b.dataset.view!=='fam-care')$('fam-home').focus({preventScroll:true});
    else $('fam-meals').focus({preventScroll:true});
    if(b.dataset.view!=='fam-care'){offer=0;describe()}
    draw();
  };
  for(const b of shelves)b.onclick=()=>switchPanel(shelves,'shelf',b.dataset.shelf);
  if(sagaDemo){
    $('fam-trial').hidden=!!p.events['complete:Market demo 100'];
    $('fam-trial').onclick=()=>{
      for(let i=1;i<=100;i++)F.award(p,'complete','Market demo '+i);
      F.credit(p,[1,2,3,4].map(i=>({ID:900000000+i,Points:i*5,DateEarned:true})));
      $('fam-trial').hidden=true;commit();tell('Demo · 100 sample victories added');
    };
    $('fam-trial').textContent='Demo · Add 100 sample victories';
  }
  const routineLabels={watch:'Watching the sky',attention:'Looking for company',explore:'Exploring the room',stretch:'Stretching in the window',groom:'Washing up',play:'Playing with yarn',sleep:'Asleep by the window',eat:'Having a meal',away:'Exploring'};
  function summary(l){
    if(l.activity==='away')return 'Out at '+F.places[l.place];
    return routineLabels[l.activity];
  }
  function carePanel(s){
    const l=p.life,t=Date.now(),away=l.activity==='away';
    scene.dataset.stage=F.stage(l,t);
    scene.classList.toggle('under-weather',!!l.sick);
    scene.classList.toggle('travelling',away);
    bowl.classList.toggle('filled',l.bowl>=0||l.activity==='eat');
    cat.hidden=away;cat.inert=away;
    dock.classList.toggle('travelling',away);
    $('fam-away').hidden=!away;
    $('fam-away').textContent=away?'Exploring '+F.places[l.place]:'';
    $('fam-profile').textContent=F.traits[l.trait]+' · '+F.stage(l,t)+' · Day '+(1+Math.floor((t-l.born)/F.day));
    $('fam-mood').textContent=l.sick?'Rest & recovery':s.label;
    $('fam-health').textContent=l.recovery?'Resting and recovering.':l.sick?'Feeling ill. Refill water, leave food and give a remedy after the meal.':l.food<=t&&l.bowl<0?'The food bowl is empty.':l.water<=t?'Time for fresh water.':t-l.lastPet>F.day?'Could use a little company.':away?'Out exploring':l.meal===l.favorite?'A favorite meal. Every crumb is gone!':'Comfortable at home';
    const water=$('fam-water'),remedy=$('fam-remedy');
    water.disabled=l.water>t+23*F.hour;
    $('fam-alert').hidden=!l.sick;
    water.title=water.disabled?'Water is full':'Refill water';
    water.setAttribute('aria-label',water.title);
    water.classList.toggle('needs-care',l.water<=t);
    $('fam-meals').classList.toggle('needs-care',l.bowl<0&&l.food<=t);
    $('fam-drink').textContent=water.disabled?'Full':l.water>t?'Top up':'Refill';
    remedy.hidden=!l.sick||!!l.recovery;
    remedy.disabled=l.water<=t||l.food<=t;
    $('fam-bowl').textContent=l.bowl>=0?'Served':l.food>t?'Fed':'Empty';
    const pick=$('fam-food'),i=+pick.value;
    for(const [k,[label]] of F.foods.entries())pick.options[k].text=label+' × '+l.pantry[k];
    const serve=$('fam-serve'),free=i===0&&!l.pantry.slice(0,4).some(Boolean)&&s.dust<2&&l.food<=t;
    serve.disabled=i===4?!l.pantry[4]||t<l.treated+F.day||['sleep','away','eat'].includes(l.activity):l.bowl>=0||(!l.pantry[i]&&!free);
    serve.textContent=i===4?'Offer treat':free?'Free ration':'Fill bowl';
    for(const b of $('fam-pantry').querySelectorAll('button')){
      const k=+b.dataset.food,n=+b.dataset.count;
      b.disabled=s.dust<F.foods[k][1]*n||l.pantry[k]+n>99;
    }
    for(const [key,list] of [['fam-notes',l.log],['fam-trips',l.trips]]){
      const box=$(key);box.replaceChildren();
      for(const [when,msg] of list.slice(0,key==='fam-trips'?60:10)){
        const row=document.createElement('p');row.textContent=new Date(when).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' · '+msg;
        box.append(row);
      }
      if(!list.length)box.textContent='The first outing is still ahead.';
    }
    if(!round)describe();
  }
  const food=$('fam-food');
  function care(kind,i,n){
    if(!F.tend(p,kind,i,n))return draw();
    fx.play('equip');
    if(kind==='buy')food.value=String(i);
    if(kind==='serve'||kind==='treat')mealMenu(false);
    tell(({buy:'Added to the pantry.',serve:'A meal is waiting.',water:'Fresh water!',remedy:'Time to rest and recover.',treat:'A favorite little treat.'})[kind]);commit();
  }
  F.foods.forEach(([label,cost,benefit],i)=>{
    food.add(new Option(label,String(i)));
    const row=document.createElement('div');row.className='fam-row';
    const title=document.createElement('div');title.innerHTML='<strong>'+label+'</strong><span>'+benefit+'</span>';row.append(title);
    for(const n of [1,5]){
      const b=document.createElement('button');
      b.dataset.food=i;b.dataset.count=n;b.textContent='×'+n+' · '+cost*n+'g';
      b.setAttribute('aria-label','Buy '+n+' '+label+' for '+cost*n+' gold');
      b.onclick=()=>care('buy',i,n);row.append(b);
    }
    $('fam-pantry').append(row);
  });
  food.onchange=()=>carePanel(F.stats(p));
  $('fam-water').onclick=()=>care('water');
  $('fam-remedy').onclick=()=>care('remedy');
  $('fam-serve').onclick=()=>care(+food.value===4?'treat':'serve',+food.value);
  function commit(sync=true){
    p.mood=F.stats(p).mood;p.last=Date.now();
    try{sagaStore.setItem('familiar.v1',JSON.stringify(p));if(sync)save()}
    catch{tell('Save failed. Check device storage.')}
    draw();
  }
  function reward(type,key){
    const before=F.stats(p);
    if(!['start','complete'].includes(type)||!F.award(p,type,key))return;

    const s=F.stats(p);
    if(s.dust>before.dust)tell('Challenge complete · +'+(s.dust-before.dust)+' gold');
    if(!['sleep','eat','away'].includes(p.life.activity)&&!round){pose('win',2600);fx.play('win')}commit();
  }
  const fx=familiarSound($('fam-audio'),$('fam-volume'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const scene=$('fam-scene'),stage=$('fam-stage'),join=$('fam-join'),activity=$('fam-activity');
  let offer=0,round=null,ballFrame=0,lastTouch=0,handUntil=0;
  const dayKey=()=>Math.floor(Date.now()/F.day);
  function bond(){
    const day=dayKey();
    if(!p.care.includes(day))p.care.push(day);
    p.mood=Math.min(100,F.stats(p).mood+2);commit();
  }
  // The bowl is anchored to the sill. The kitten's route is measured in scene widths.
  const petCooldown=30000;
  let walkFrame=0,position=.5;
  function drift(place,arrive,delay=0){
    cancelAnimationFrame(walkFrame);
    const width=scene.clientWidth;
    const dish=width?parseFloat(getComputedStyle(bowl).left)/width:.2;
    const from=stage.dataset.place==='dish'&&!walkFrame?dish:position;
    const to=place==='dish'?dish:place==='left'?.41:place==='right'?.72:.5;
    stage.dataset.place=place;
    const distance=Math.abs(to-from)*width;
    const direction=Math.sign(to-from);
    function finish(){
      walkFrame=0;position=to;
      stage.style.removeProperty('--route');
      delete stage.dataset.walk;
      player.stride?.(0,0,0);
      arrive?.();
    }
    if(!room.open||distance<4||reduced.matches||document.hidden)return finish();
    const steps=Math.max(2,Math.round(distance/Math.max(18,cat.clientWidth*.145)));
    const duration=steps*252,begin=performance.now()+delay;
    stage.dataset.walk=direction<0?'left':'right';
    function step(now){
      if(now<begin){walkFrame=requestAnimationFrame(step);return}
      if(!room.open||now>=begin+duration||reduced.matches)return finish();
      const u=(now-begin)/duration;
      const t=(u-.08*Math.sin(2*Math.PI*u));
      const phase=t*steps*Math.PI,weight=Math.min(1,u*8,(1-u)*8);
      position=from+(to-from)*t;
      stage.style.setProperty('--route',position*100+'%');
      player.stride?.(phase,direction,weight);
      walkFrame=requestAnimationFrame(step);
    }
    stage.style.setProperty('--route',from*100+'%');
    walkFrame=requestAnimationFrame(step);
  }
  function describe(){
    if(round)return;
    join.hidden=!offer;
    if(join.textContent!=='Join in')join.textContent='Join in';
    const message=stage.dataset.walk&&p.life.activity==='eat'?'Heading to the bowl':offer?'A ball of yarn rolls your way…':handUntil>Date.now()?'Looking for a little affection':summary(p.life,Date.now());
    if(activity.textContent!==message)activity.textContent=message;
  }
  function hand(){
    const now=Date.now();
    if(walkFrame||now-p.life.lastStroke<petCooldown||round||['away','sleep','eat'].includes(p.life.activity)||status==='sleep'||status==='win'||now-lastTouch<1800)return;
    lastTouch=now;
    if(handUntil>now||(['idle','look','blink','doze'].includes(status)&&Math.random()<(p.life.sick?.15:p.life.trait===3?.86:.62))){
      handUntil=0;p.life.touched=p.life.lastPet=p.life.lastStroke=now;pose('pet',1600);fx.play('pet');bond();
      tell(choose(['Prrrr…','A slow blink.','A little head bump.']));
    }else if(status==='idle')tell('Still watching the window…');
  }
  cat.onclick=hand;
  // Native click covers a mouse release, tap or keyboard activation exactly once.
  cat.onkeydown=e=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault()};
  function endGame(finished){
    cancelAnimationFrame(ballFrame);offer=0;
    const score=round?.hits;round=null;
    scene.classList.remove('fishing','in-range');player.track?.(0);
    views.forEach(b=>b.disabled=false);$('fam-meals').disabled=false;join.hidden=true;
    if(finished){

      p.life.touched=p.life.lastPet=Date.now();bond();
      tell(score+'/5 catches'+(score===5?' · Perfect!':''));
      pose(score>=3?'win':'look',2100);fx.play(score>=3?'win':'equip');
    }
    describe();
  }
  function pass(now){
    if(!round)return;
    const r=round, duration=(reduced.matches?2650:2100)-r.turn*110;
    const t=(now-r.start)/duration;
    if(t>=1){
      if(++r.turn===5){endGame(true);return}
      r.start=now;r.tried=false;
    }
    const u=Math.max(0,(now-r.start)/duration);
    const x=.5+(r.turn%2?-1:1)*(.47*Math.cos(u*Math.PI));
    scene.style.setProperty('--ball-x',100*x+'%');
    player.track?.((x-.5)*2);
    r.ready=Math.abs(x-.5)<(reduced.matches?.21:.145);
    scene.classList.toggle('in-range',r.ready&&!r.tried);
    const label=r.tried?'Wait…':r.ready?'Catch!':'Watch';
    if(join.textContent!==label)join.textContent=label;
    const score='Yarn · '+(r.turn+1)+'/5 · '+r.hits+' caught';
    if(activity.textContent!==score)activity.textContent=score;
    ballFrame=requestAnimationFrame(pass);
  }
  join.onclick=()=>{
    if(!round){
      if(!offer)return;
      offer=0;handUntil=0;drift('center');fx.play('equip');
      views.forEach(b=>b.disabled=true);mealMenu(false);$('fam-meals').disabled=true;
      scene.classList.add('fishing');
      tell('Tap Catch when the yarn glows!');
      round={start:performance.now()+700,hits:0,turn:0};pose('idle');pass(performance.now());return;
    }
    if(round.tried)return;
    round.tried=true;
    if(round.ready){
      round.hits++;pose('catch',470);fx.play('catch');tell('Caught! · '+round.hits+'/5');
    }else{tell('Just missed…');fx.play('miss')}
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&round)endGame(false)});

  entry.onclick=$('fam-open').onclick=()=>{
    checkLife();room.showModal();$('fam-input').value=p.name;draw();room.scrollTop=0};
  $('fam-close').onclick=()=>room.close();
  room.onclose=()=>{endGame(false);fx.stop();move();switchPanel(views,'view','fam-care');switchPanel(shelves,'shelf','fam-provisions')};
  $('fam-form').onsubmit=e=>{e.preventDefault();p.name=$('fam-input').value.trim().slice(0,24);commit();tell('A happy little chirp!')};
  $('fam-hide').onchange=e=>{p.hide=e.target.checked;commit()};

  const pause=()=>{cat.classList.toggle('paused',!visible||document.hidden);player.pause(!visible||document.hidden)};
  // The same cat moves between the dock and dialog. Recheck its current
  // bounds instead of trusting a queued intersection from the old layout.
  function syncVisibility(){
    const rect=cat.getBoundingClientRect();
    const shown=rect.width>0 && rect.height>0 && rect.bottom>0 && rect.right>0 &&
      rect.top<innerHeight && rect.left<innerWidth;
    if(shown!==visible){visible=shown;pause()}
  }
  new IntersectionObserver(syncVisibility).observe(cat);
  document.addEventListener('visibilitychange',pause);
  let activeSince=-1,nextGesture=0,lastCheck=0,blinkAt=0;
  function routine(now){
    const l=p.life;
    if(activeSince===l.since)return;
    activeSince=l.since;
    if(round)endGame(false);
    offer=handUntil=0;player.track?.(0);
    nextGesture=now+3000;
    const a=l.activity;
    if(l.trips.length&&now-l.trips[0][0]<60000)tell('Brought back a find! '+l.trips[0][1]);
    const arriving=()=>{
      if(p.life.activity!==a)return;
      if(a==='sleep'||a==='eat')pose(a,Math.max(1,p.life.end-Date.now()));
      else pose('idle');
    };
    if(a==='eat'){
      if(notice==='A meal is waiting.'){notice='';expires=0;$('fam-reaction').textContent=''}
      const sleeping=status==='sleep';
      pose(sleeping?'wake':'idle');
      drift('dish',arriving,sleeping?900:0);
    }else if(stage.dataset.place==='dish'){
      pose('idle');drift('center',arriving,680);
    }else if(a==='sleep')pose(a,Math.max(1,l.end-now));
    else{
      if(status==='sleep')pose('wake',1450);
      else pose('idle');
      if(a==='attention'&&now-l.lastStroke>=petCooldown)handUntil=now+20000;
    }
    describe();
  }
  function checkLife(){
    const now=Date.now();
    F.adopt(p,now);
    const changed=F.advance(p,now);
    routine(now);
    if(changed)commit();
    else if(now-lastCheck>=30000){carePanel(F.stats(p));lastCheck=now}
  }
  setInterval(()=>{
    if(document.hidden)return;
    const now=Date.now();
    if(now>=p.life.end||now-lastCheck>=30000||activeSince!==p.life.since)checkLife();
    if(notice&&now>expires){notice='';$('fam-reaction').textContent='';$('fam-note').textContent=summary(p.life,now)+' · '+F.stats(p).dust+' gold'}
    // Recover even when the browser misses an intersection on reflow.
    syncVisibility();
    if(!visible||p.life.activity==='away')return;
    if(offer&&now>offer)offer=0;
    if(now>until)pose('idle');
    if(round||walkFrame)return;
    if(status==='idle'&&!cat.dataset.live&&now>=blinkAt&&now<nextGesture){
      pose('blink',285);blinkAt=now+3100+Math.random()*4100;
    }
    if(status==='idle'&&now>=nextGesture&&!offer){
      const a=p.life.activity;
      if(a==='play'){
        pose('play',2300);
        if(room.open&&!$('fam-care').hidden){offer=Math.min(now+18000,p.life.end-13000);if(offer<now)offer=0}
      }else if(a==='explore'){
        drift(choose(['left','center','right'].filter(x=>x!==stage.dataset.place)));
        pose('look',3800);
      }
      else if(a==='groom')pose('groom',3400);
      else if(a==='stretch')pose('yawn',2700);
      else pose(choose(['look','look','surprise']),2600);
      nextGesture=now+(a==='play'?32000:a==='explore'?24000+Math.random()*22000:8000+Math.random()*12000);
    }
    describe();
  },250);
  const first=!p.life;
  F.adopt(p);checkLife();draw();
  if(first)commit(false);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkLife()});
  const params=new URLSearchParams(location.search);
  if(sagaDemo&&(params.has('shop')||params.get('room')==='1')){
    entry.click();if(params.has('shop'))$('fam-market').click();
  }
  window.addEventListener('storage',e=>{
    if(!sagaDemo&&e.key===cloudScope+'familiar.v1'&&e.newValue){
      try{p=F.merge(p,JSON.parse(e.newValue));checkLife();draw()}catch{}
    }
  });
  return {reward,credit(list){
    const gold=F.credit(p,list);
    if(gold){tell('Achievements · +'+gold+' gold');commit()}
  },history(entries){
    let changed=false;
    for(const [key,t] of entries)if(Number.isSafeInteger(t)&&t>0&&!p.events['complete:'+key]){
      p.events['complete:'+key]=t;changed=true;
    }
    if(changed)commit(false);
  },read:()=>p.last?F.clean(p):null,apply(raw){if(raw?.v===1){p=F.clean(raw);checkLife();try{sagaStore.setItem('familiar.v1',JSON.stringify(p))}catch{tell('Storage unavailable')}draw()}}};
}
