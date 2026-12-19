/* Private companion journal. Rebuild totals from distinct milestones, never imported balances. */
const Familiar = (() => {
  const oldRates = {yarn:[10,12],start:[50,20], resume:[75,30], milestone:[100,40], achievement:[50,15], weekly:[250,100], finish:[500,200], complete:[1000,400]};
  const rates=Object.fromEntries(Object.entries(oldRates).map(([k,[x,g]])=>[k,[x,['complete','weekly'].includes(k)?g:0]]));
  const catalog = [
    ['ranger','Briar Scout',20,1,'outfit'],
    ['mage','Starweaver',120,1,'outfit','badges',4],
    ['rose','Rose Knight',300,1,'outfit','clears',1],
    ['regent','Eclipse Regent',2500,1,'outfit','clears',100],
    ['pin','Star hairpin',20,1,'ear'],['bed','Velvet cushion',40,1,'floor'],
    ['light','Fireflies',60,2,'sky'],['tiara','Moon diadem',100,3,'ear'],
    ['orb','Moonball',35,1,'toy'],['rug','Royal pillow',150,4,'floor'],['night','Twilight sky',180,5,'sky']
  ];
  const day=86400000, fresh=()=>({v:1,legacy:[],life:null,name:'',events:{},ra:{},served:0,pending:0,meals:[],care:[],mood:65,last:0,owned:[],wear:[],place:'center',hide:false});
  const hour=3600000,minute=60000;
  const foods=[['Kibble',2,'A full day of food'],['Fresh fish',5,'Extra happiness'],['Royal chicken',8,'Extra energy'],['Moonlit stew',12,'Better finds'],['Star treat',3,'A little affection']];
  const places=['Moonlit Woods','Crystal Lake','Forgotten Cathedral','Whispering Caverns','Floating Kingdom','Astral Archives'];
  const finds=['a crooked stick','a moonflower','a piece of sea glass','a silver feather','a tiny brass key','a fallen star'];
  const traits=['Curious','Sleepy','Mischievous','Affectionate','Adventurous'];
  const activities=['watch','play','groom','sleep','explore','eat','away','attention','stretch'];
  function adopt(p,now=Date.now(),seed=Math.floor(Math.random()*1e9)){
    if(p.life)return p.life;
    const l=p.life={born:now,stamp:now,touched:now,seed,trait:seed%5,favorite:Math.floor(seed/7)%4,food:Math.max(now,(p.meals.at(-1)||0)+3*day),water:now+day,
      bowl:p.pending?3:-1,pantry:[2,0,0,0,0],sick:0,recovery:0,energy:80,meal:-1,
      activity:'watch',since:now,end:now+5*minute,trip:now+2*hour,place:-1,lastPet:now,lastStroke:0,treated:0,
      log:[],trips:[],spent:[0,0,0,0,0],gifts:{},visits:0};
    p.last=now;note(l,now,'Settled into a new home.');
    return l;
  }
  function note(l,t,msg){
    l.log.unshift([t,msg]);l.log.length=Math.min(24,l.log.length);
  }
  function roll(l){
    l.seed=(Math.imul(1664525,l.seed)+1013904223)>>>0;
    return l.seed/4294967296;
  }
  function stage(l,t){
    const age=(t-l.born)/day;
    return age<30?'Kitten':age<90?'Adolescent':age<365?'Adult':'Mature familiar';
  }
  function balance(l){
    return Object.values(l.gifts).reduce((a,b)=>a+b,0)-l.spent.reduce((a,b,i)=>a+b*foods[i][1],0);
  }
  function health(l,t){
    const empty=Math.min(l.food,l.water);
    if(!l.sick&&t>=empty+2*day){
      l.sick=empty+2*day;
      note(l,l.sick,'Feeling poorly. Needs fresh water, food and a remedy.');
    }
    if(l.recovery&&t>=l.recovery){
      note(l,l.recovery,'Back on four paws after a good rest.');
      l.sick=l.recovery=0;
    }
  }
  function stepLife(p,t){
    const l=p.life,old=l.activity,r=()=>roll(l),minutes=(a,b)=>Math.floor((a+(b-a)*r())*minute);
    health(l,t);
    if(old==='away'){
      const key=Math.floor(l.since/day),lucky=l.meal===3&&l.food>l.since;
      const n=r(),coins=n<(lucky?.1:.025)?25+Math.floor(r()*51):n<.55?1+Math.floor(r()*15):0;
      const find=Math.floor(r()*finds.length);
      if(!Object.hasOwn(l.gifts,key))l.gifts[key]=coins;
      const msg=places[l.place]+' · '+(coins?coins+' gold':finds[find]);
      l.trips.unshift([t,msg]);l.trips.length=Math.min(60,l.trips.length);
      note(l,t,'Came home from '+msg);l.visits++;l.trip=t+Math.floor((19+r()*15)*hour);
      l.energy=Math.max(0,l.energy-36);
    }else if(old==='sleep')l.energy=Math.min(100,l.energy+Math.round((t-l.since)/minute*.95)+(p.wear.some(x=>['bed','rug'].includes(x))?12:0));
    else l.energy=Math.max(0,l.energy-(old==='play'?20:old==='explore'?10:5));
    const fed=l.food>t,water=l.water>t,late=(new Date(t).getHours()+2)%24<9;
    let action,duration;
    if(!fed&&l.bowl>=0){
      l.meal=l.bowl;l.bowl=-1;l.food=t+day;
      if(l.meal===2)l.energy=100;
      if(l.meal===l.favorite)note(l,t,'Licked the bowl clean. A favorite!');
      action='eat';duration=minutes(.5,1.5);note(l,t,'Ate '+foods[l.meal][0].toLowerCase()+'.');
    }else if(l.sick||l.energy<20||old!=='sleep'&&r()<(late?.46:l.trait===1?.22:.09)){
      action='sleep';duration=late||l.sick||l.energy<15?minutes(60,180):minutes(15,45);
      if(old!=='sleep')note(l,t,'Fell asleep by the window.');
    }else if(fed&&water&&t>=l.trip&&l.energy>=45&&r()<(l.trait===4?.8:.45)){
      action='away';duration=minutes(60,360);l.place=Math.floor(r()*places.length);
      note(l,t,'Slipped out to '+places[l.place]+'.');
    }else{
      const options=['watch','watch','groom','explore','stretch','attention',['explore','watch','play','attention','explore'][l.trait]];
      if(fed&&water){options.push('play','play');if(p.wear.includes('orb'))options.push('play','play')}else if(options.includes('attention'))options.push('watch');
      const eligible=options.filter(a=>a!==old&&(fed&&water||a!=='play'));
      action=eligible[Math.floor(r()*eligible.length)];
      duration=action==='watch'?minutes(5,20):action==='groom'?minutes(2,5):action==='play'?minutes(3,10):minutes(2,10);
      if(action==='play')note(l,t,'Chased a ball of yarn.');
      if(old==='sleep')note(l,t,'Woke up and stretched.');
    }
    l.activity=action;l.since=t;l.end=t+duration;l.stamp=t;
  }
  function advance(p,now=Date.now()){
    const l=p.life;
    if(!l||now<l.stamp)return false;
    const before=[l.end,l.sick,l.recovery];
    // Once supplies are exhausted the only long-term activity is recovery sleep.
    while(l.end<=now){
      stepLife(p,l.end);
      if(l.sick&&!l.recovery&&l.bowl<0&&now-l.end>day){
        const skip=Math.floor((now-l.end)/day)*day;
        l.since+=skip;l.end+=skip;l.stamp=l.since;
      }
    }
    health(l,now);
    if(l.activity==='sleep'&&l.sick&&l.bowl>=0&&l.food<=now&&l.end>now+minute)l.end=now+minute;
    const changed=before[0]!==l.end||before[1]!==l.sick||before[2]!==l.recovery;
    if(changed)p.last=Math.max(p.last,l.stamp,l.sick);
    return changed;
  }
  function tend(p,kind,i=0,count=1,t=Date.now()){
    const l=p.life;
    advance(p,t);
    if(!l||t<l.stamp)return false;
    const gold=stats(p,t).dust;
    if(kind==='buy'){
      if(!Number.isInteger(i)||!foods[i]||![1,5].includes(count)||gold<count*foods[i][1]||l.pantry[i]+count>99)return false;
      l.spent[i]+=count;l.pantry[i]+=count;
    }else if(kind==='serve'){
      if(!Number.isInteger(i)||i<0||i>3||l.bowl!==-1)return false;
      if(l.pantry[i])l.pantry[i]--;
      else if(i!==0||gold>=2||l.pantry.slice(0,4).some(Boolean)||t<l.food)return false;
      l.bowl=i;
      if(l.food<=t&&l.activity!=='away'&&(l.activity!=='sleep'||l.sick))l.end=Math.min(l.end,t+15000+Math.floor(roll(l)*45000));
      note(l,t,'Left '+foods[i][0].toLowerCase()+' in the bowl.');
    }else if(kind==='water'){
      if(l.water>t+23*hour)return false;
      l.water=t+day;note(l,t,'Fresh water in the bowl.');
    }else if(kind==='remedy'){
      if(!l.sick||l.recovery||l.food<=t||l.water<=t)return false;
      l.recovery=t+2*hour;note(l,t,'Took a remedy and settled down to rest.');
    }else if(kind==='treat'){
      if(!l.pantry[4]||t<l.treated+day||['sleep','away','eat'].includes(l.activity))return false;
      l.pantry[4]--;l.treated=t;l.lastPet=t;note(l,t,'Enjoyed a star treat.');
    }else return false;
    if(kind!=='buy'&&!p.care.includes(Math.floor(t/day)))p.care.push(Math.floor(t/day));
    p.last=l.touched=l.stamp=t;return true;
  }
  function cleanLife(raw){
    const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<1e14;
    if(!raw||!activities.includes(raw.activity)||!['born','stamp','seed','food','water','sick','recovery','since','end','trip','lastPet','treated','visits'].every(k=>valid(raw[k]))||
      raw.end<=raw.since||raw.end-raw.since>6*hour||raw.stamp<raw.born||!raw.born)return null;
    const l=adopt({meals:[]},raw.born,raw.seed);
    for(const k of Object.keys(l))if(typeof l[k]==='number'&&Number.isSafeInteger(raw[k]))l[k]=raw[k];
    if(l.favorite<0||l.favorite>3||l.place< -1||l.place>=places.length||l.trait<0||l.trait>4||l.bowl< -1||l.bowl>3||l.meal< -1||l.meal>3)return null;
    l.lastStroke=valid(raw.lastStroke)&&raw.lastStroke<=Date.now()?raw.lastStroke:0;
    l.activity=raw.activity;
    for(const k of ['spent','pantry'])l[k]=foods.map((_,i)=>valid(raw[k]?.[i])?Math.min(k==='spent'?1000000:99,raw[k][i]):0);
    for(const k of ['log','trips'])l[k]=Array.isArray(raw[k])?raw[k].filter(a=>Array.isArray(a)&&valid(a[0])&&typeof a[1]==='string').slice(0,k==='log'?24:60).map(([t,m])=>[t,m.slice(0,150)]):[];
    for(const [k,v] of Object.entries(raw.gifts||{}))if(/^\d{1,7}$/.test(k)&&valid(v)&&v<=75)l.gifts[k]=v;
    return l;
  }

  function stats(p,now=Date.now()){
    let xp=0,dust=0,bond=p.care.length;
    for(const id of Object.keys(p.events)){
      const [x,d]=(p.legacy.includes(id)?oldRates:rates)[id.split(':')[0]];
      xp+=x;dust+=d;bond+=Math.ceil(x/25);
    }
    for(const [id,,cost] of catalog)if(p.owned.includes(id))dust-=cost;
    const scores=Object.values(p.ra),badges=scores.length;
    const clears=Object.keys(p.events).filter(k=>k.startsWith('complete:')).length;
    const fedUntil=(p.meals.at(-1)||0)+3*day;
    dust+=scores.reduce((a,b)=>a+2*b,0)-(p.meals.length+(p.pending?1:0))*2;
    const level=1+Math.floor(Math.sqrt(xp/100)), next=level*level*100;
    const resting=p.last?Math.max(40,p.mood-Math.max(0,Math.floor((now-p.last)/day)-2)*3):65;
    let mood=now<fedUntil&&p.meals.length?100:Math.min(84,resting);
    const l=p.life;
    if(l){
      dust+=balance(l);
      const cared=l.food>now&&l.water>now;
      mood=l.sick?40:!cared?55:Math.min(100,75+(l.meal===l.favorite?5:0)+(l.meal===1?10:0)+(now-l.lastPet<day?10:0)+(now-l.treated<day?10:0)+(p.wear.includes('orb')?5:0)+(p.wear.some(k=>['bed','rug'].includes(k))?5:0));
    }
    return {badges,clears,fedUntil,xp,dust,level,next,bond,mood,label:mood>=85?'Thriving':mood>=65?'Happy':'Content'};
  }
  function credit(p,list){
    let gold=0;
    for(const a of list||[]){
      const id=Number(a.ID);
      if(!(a.DateEarned||a.DateEarnedHardcore)||!Number.isSafeInteger(id)||id<=0||p.ra[id])continue;
      const score=Math.max(1,Math.min(100,Math.round(Number(a.Points)||5)));
      p.ra[id]=score;gold+=score*2;
    }
    return gold;
  }
  function feed(p,now=Date.now()){
    const s=stats(p,now);
    if(p.pending||s.dust<2||now<s.fedUntil)return false;
    p.pending=now;p.last=now;return true;
  }
  function eat(p,now=Date.now()){
    if(!p.pending||p.pending>now)return false;
    p.served=p.pending;p.pending=0;
    p.meals.push(now);p.mood=100;p.last=now;return true;
  }
  const unlocked=(s,item)=>s.level>=item[3]&&(!item[5]||s[item[5]]>=item[6]);
  function clean(raw){
    const p=fresh();
    if(raw?.v!==1)return p;
    p.name=typeof raw.name==='string'?raw.name.trim().slice(0,24):'';
    p.hide=raw.hide===true;
    if(['left','right'].includes(raw.place))p.place=raw.place;
    for(const [id,time] of Object.entries(raw.events||{})){
      if(/^(yarn|start|resume|milestone|achievement|weekly|finish|complete):.{1,400}$/.test(id)&&Number.isSafeInteger(time)&&time>0)p.events[id]=time;
    }
    if(Array.isArray(raw.care))p.care=[...new Set(raw.care.filter(n=>Number.isSafeInteger(n)&&n>=0))].sort((a,b)=>a-b);
    if(Number.isSafeInteger(raw.last)&&raw.last>0)p.last=raw.last;
    if(Number.isInteger(raw.mood))p.mood=Math.min(100,Math.max(40,raw.mood));
    for(const [id,n] of Object.entries(raw.ra||{})){
      if(/^[1-9]\d*$/.test(id)&&Number.isSafeInteger(+id)&&Number.isInteger(n)&&n>=1&&n<=100)p.ra[id]=n;
    }
    p.legacy=Object.keys(p.events).filter(id=>!Array.isArray(raw.legacy)||raw.legacy.includes(id));
    p.life=cleanLife(raw.life);
    const s=stats(p);
    let dust=s.dust;
    for(const item of catalog){
      const [id,,cost,,slot]=item;
      if(!Array.isArray(raw.owned)||!raw.owned.includes(id)||!unlocked(s,item)||cost>dust)continue;
      dust-=cost;p.owned.push(id);
      if(Array.isArray(raw.wear)&&raw.wear.includes(id)&&!catalog.some(c=>c[4]===slot&&p.wear.includes(c[0])))p.wear.push(id);
    }
    if(Array.isArray(raw.meals))for(const time of [...raw.meals].sort((a,b)=>a-b)){
      if(Number.isSafeInteger(time)&&time>0&&time<=Date.now()+60000&&time>=(p.meals.at(-1)||0)+3*day&&dust>=2){
        p.meals.push(time);dust-=2;
      }
    }
    if(Number.isSafeInteger(raw.served)&&raw.served>0&&raw.served<=p.meals.at(-1))p.served=raw.served;
    if(Number.isSafeInteger(raw.pending)&&raw.pending>p.served&&raw.pending<=Date.now()+60000&&raw.pending>=(p.meals.at(-1)||0)+3*day&&dust>=2)p.pending=raw.pending;
    return p;
  }
  function merge(a,b){
    a=clean(a);b=clean(b);
    const recent=a.last>=b.last?a:b;
    // A newly opened device cannot replace the established companion.
    const x=a.life,y=b.life;
    const life=!x?y:!y?x:x.born!==y.born?(x.born<y.born?x:y):
      x.touched!==y.touched?(x.touched>y.touched?x:y):(x.stamp>=y.stamp?x:y);
    if(x&&y&&x.born===y.born)life.gifts={...x.gifts,...y.gifts};
    if(x&&y&&x.born===y.born)life.lastStroke=Math.max(x.lastStroke,y.lastStroke);
    const owner=life===x?a:b;
    return clean({...recent,name:recent.name||owner.name,life,legacy:[...a.legacy,...b.legacy],pending:Math.max(a.pending,b.pending),served:Math.max(a.served,b.served),ra:{...b.ra,...a.ra},meals:[...a.meals,...b.meals],events:{...b.events,...a.events},care:[...a.care,...b.care],owned:[...a.owned,...b.owned]});
  }
  function award(p,type,key,now=Date.now()){
    const id=type+':'+key;
    if(!Object.hasOwn(rates,type)||!key||p.events[id])return false;
    p.mood=Math.min(100,stats(p,now).mood+10);p.last=now;p.events[id]=now;
    if(type==='complete'&&wins(p,week(now))>=2)award(p,'weekly',week(now),now);
    return true;
  }
  function shop(p,id){
    const item=catalog.find(c=>c[0]===id);
    if(!item)return false;
    const [,,cost,,slot]=item,s=stats(p);
    if(!p.owned.includes(id)){
      if(s.dust<cost||!unlocked(s,item))return false;
      p.owned.push(id);
    }
    const off=p.wear.includes(id);
    p.wear=p.wear.filter(k=>!catalog.some(c=>c[4]===slot&&c[0]===k));
    if(!off)p.wear.push(id);
    return true;
  }
  const week=now=>Math.floor((now/day+3)/7);
  const wins=(p,w)=>Object.entries(p.events).filter(([k,t])=>k.startsWith('complete:')&&week(t)===w).length;
  return {adopt,advance,tend,foods,traits,places,stage,hour,minute,credit,feed,eat,unlocked,week,wins,fresh,stats,clean,merge,award,shop,catalog,rates,day};
})();
if(typeof module!=='undefined')module.exports=Familiar;
