/* Guide progress is the union of completed quests and individual achievement IDs. */
const Familiar=(()=>{
  const fresh=()=>({v:1,name:'',last:0,home:0,events:{},ra:{},owned:[]});
  const equipment=['ranger','mage','rose','regent','pin','bed','light','tiara','orb','rug','night'];
  function clean(raw){
    const p=fresh();
    if(raw?.v!==1)return p;
    if(typeof raw.name==='string')p.name=raw.name.trim().slice(0,24);
    if(Number.isSafeInteger(raw.last)&&raw.last>0)p.last=raw.last;
    // Carry forward previously unlocked homes and keepsakes from older saves.
    const home=raw.home??raw.life?.home;
    if(Number.isInteger(home)&&home>=0&&home<=4)p.home=home;
    if(Array.isArray(raw.owned))p.owned=equipment.filter(id=>raw.owned.includes(id));
    for(const [id,time] of Object.entries(raw.events||{})){
      if(/^(start|complete):.{1,400}$/.test(id)&&Number.isSafeInteger(time)&&time>0)p.events[id]=time;
    }
    for(const [id,n] of Object.entries(raw.ra||{})){
      if(/^[1-9]\d*$/.test(id)&&Number.isSafeInteger(+id)&&Number.isInteger(n)&&n>=1&&n<=100)p.ra[id]=n;
    }
    return p;
  }
  function merge(a,b){
    a=clean(a);b=clean(b);
    const recent=a.last>=b.last?a:b;
    return clean({...recent,name:recent.name||a.name||b.name,home:Math.max(a.home,b.home),
      events:{...b.events,...a.events},ra:{...b.ra,...a.ra},owned:[...a.owned,...b.owned]});
  }
  function stats(p){
    return {home:p.home,clears:Object.keys(p.events).filter(k=>k.startsWith('complete:')).length};
  }
  function achievements(p,list){
    let count=0;
    for(const a of list||[]){
      const id=Number(a.ID);
      if(!(a.DateEarned||a.DateEarnedHardcore)||!Number.isSafeInteger(id)||id<=0||p.ra[id])continue;
      p.ra[id]=Math.max(1,Math.min(100,Math.round(Number(a.Points??5)||1)));
      count++;
    }
    return count;
  }
  function record(p,type,key,now=Date.now()){
    const id=type+':'+key;
    if(!['start','complete'].includes(type)||!key||p.events[id])return false;
    p.last=now;p.events[id]=now;return true;
  }
  return {fresh,clean,merge,stats,achievements,record};
})();
if(typeof module!=='undefined')module.exports=Familiar;
