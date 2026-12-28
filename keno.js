// Multipliers in tenths, indexed by difficulty, number of picks and matches.
// Each ticket costs a multiple of 10 Gold. All credits are exact integers.
const Keno=(()=>{
  const tables={
    classic:[null,
      [3,30],
      [0,17,56],
      [0,9,35,80],
      [0,5,23,58,140],
      [0,2,16,44,95,200],
      [0,1,11,31,68,150,300],
      [0,0,8,22,53,110,230,500],
      [0,0,5,17,39,82,170,350,750],
      [0,0,4,12,29,64,130,275,550,1100],
      [0,0,2,9,24,50,105,215,440,880,1750]],
    low:[null,
      [7,18],
      [4,14,37],
      [2,11,25,56],
      [1,8,20,38,70],
      [0,5,16,33,64,120],
      [0,3,12,27,50,90,160],
      [0,2,9,21,40,72,125,220],
      [0,2,7,16,31,58,100,175,300],
      [0,1,6,13,25,45,80,140,250,425],
      [0,1,4,11,21,38,65,120,200,350,600]],
    medium:[null,
      [1,36],
      [0,15,69],
      [0,6,41,120],
      [0,2,24,82,225],
      [0,0,14,54,150,400],
      [0,0,8,34,98,260,650],
      [0,0,4,22,71,180,470,1200],
      [0,0,2,15,48,130,340,860,2200],
      [0,0,0,10,35,96,250,630,1600,4000],
      [0,0,0,6,24,70,180,460,1150,2900,7250]],
    high:[null,
      [0,39],
      [0,12,89],
      [0,1,50,204],
      [0,0,22,108,350],
      [0,0,9,62,220,700],
      [0,0,2,37,145,470,1450],
      [0,0,0,20,90,300,930,2800],
      [0,0,0,9,57,200,625,1900,5750],
      [0,0,0,2,36,143,450,1375,4200,12500],
      [0,0,0,0,21,93,310,950,2900,8700,26000]]
  };

  function choose(n,k){
    if(k<0 || k>n) return 0;
    let ways=1;
    for(let i=1;i<=k;i++) ways=ways*(n-i+1)/i;
    return ways;
  }
  function payouts(risk,n){
    if(!Object.hasOwn(tables,risk) || !Number.isInteger(n) || n<1 || n>10) return [];
    const total=choose(40,10);
    return tables[risk][n].map((rate,hits)=>({
      hits,rate,probability:choose(n,hits)*choose(40-n,10-hits)/total
    }));
  }
  function valid(numbers){
    return Array.isArray(numbers) && numbers.length>0 && numbers.length<=10 &&
      new Set(numbers).size===numbers.length && Array.from(numbers).every(n=>Number.isInteger(n)&&n>=1&&n<=40);
  }
  function allowed(stake,risk,picks,balance){
    if(!Number.isSafeInteger(balance) || !Number.isSafeInteger(stake) || stake<10 || stake%10 || stake>balance ||
      typeof risk!=="string" || !Object.hasOwn(tables,risk) || !valid(picks)) return false;
    const max=stake/10*tables[risk][picks.length].at(-1);
    return Number.isSafeInteger(max*60000) && Number.isSafeInteger(balance-stake+max);
  }
  // A new pool on each call. Discard the uneven tail of the random range.
  function sample(count=10){
    if(!Number.isInteger(count) || count<1 || count>10) throw RangeError("Pick 1 to 10 numbers");
    const pool=Array.from({length:40},(_,i)=>i+1),word=new Uint32Array(1);
    for(let i=0;i<count;i++){
      const size=40-i,limit=Math.floor(4294967296/size)*size;
      do{crypto.getRandomValues(word)}while(word[0]>=limit);
      const j=i+word[0]%size;
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool.slice(0,count);
  }
  function score(record){
    const {picks,draw,risk,stake}=record;
    const hits=draw.filter(n=>picks.includes(n)).length;
    const rate=tables[risk][picks.length][hits];
    const returned=stake/10*rate;
    return {record,hits,rate,returned,net:returned-stake};
  }
  function draw(stake,risk,picks,balance){
    if(!allowed(stake,risk,picks,balance)) return null;
    return score({id:crypto.randomUUID(),stake,risk,picks:[...picks],draw:sample()});
  }
  // Saved results are display-only. Reject records without a matching ledger entry.
  function restore(raw,journal){
    if(!raw || typeof raw.id!=="string" || !/^[a-f0-9-]{36}$/.test(raw.id) ||
      !allowed(raw.stake,raw.risk,raw.picks,raw.stake) || !valid(raw.draw) || raw.draw.length!==10) return null;
    const {id,stake,risk,picks,draw}=raw;
    const ticket={id,stake,risk,picks,draw};
    return journal?.["round:"+id]===score(ticket).net ? ticket : null;
  }
  return {sample,payouts,allowed,draw,restore,score};
})();
if(typeof module!=="undefined") module.exports=Keno;
