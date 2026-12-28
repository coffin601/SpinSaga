// Stake Originals' published Keno math (https://stake.com/casino/games/keno).
// Rate in hundredths by mode, number picked, then matches starting at zero.
const Keno=(()=>{
  const tables={
    classic:[null,
      [0,396],
      [0,190,450],
      [0,100,310,1040],
      [0,80,180,500,2250],
      [0,25,140,410,1650,3600],
      [0,0,100,368,700,1650,4000],
      [0,0,47,300,450,1400,3100,6000],
      [0,0,0,220,400,1300,2200,5500,7000],
      [0,0,0,155,300,800,1500,4400,6000,8500],
      [0,0,0,140,225,450,800,1700,5000,8000,10000]],
    low:[null,
      [70,185],
      [0,200,380],
      [0,110,138,2600],
      [0,0,220,790,9000],
      [0,0,150,420,1300,30000],
      [0,0,110,200,620,10000,70000],
      [0,0,110,160,350,1500,22500,70000],
      [0,0,110,150,200,550,3900,10000,80000],
      [0,0,110,130,170,250,750,5000,25000,100000],
      [0,0,110,120,130,180,350,1300,5000,25000,100000]],
    medium:[null,
      [40,275],
      [0,180,510],
      [0,0,280,5000],
      [0,0,170,1000,10000],
      [0,0,140,400,1400,39000],
      [0,0,0,300,900,18000,71000],
      [0,0,0,200,700,3000,40000,80000],
      [0,0,0,200,400,1100,6700,40000,90000],
      [0,0,0,200,250,500,1500,10000,50000,100000],
      [0,0,0,160,200,400,700,2600,10000,50000,100000]],
    high:[null,
      [0,396],
      [0,0,1710],
      [0,0,0,8150],
      [0,0,0,1000,25900],
      [0,0,0,450,4800,45000],
      [0,0,0,0,1100,35000,71000],
      [0,0,0,0,700,9000,40000,80000],
      [0,0,0,0,500,2000,27000,60000,90000],
      [0,0,0,0,400,1100,5600,50000,80000,100000],
      [0,0,0,0,350,800,1300,6300,50000,80000,100000]]
  };

  // Pre-update tickets used tenths. Only read these to display settled history.
  const legacyTenths={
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
    if(typeof balance!=="number" || !Number.isSafeInteger(balance*10) || !Number.isSafeInteger(stake) || stake<10 || stake%10 || stake>balance ||
      typeof risk!=="string" || !Object.hasOwn(tables,risk) || !valid(picks)) return false;
    const maxTenths=stake/10*tables[risk][picks.length].at(-1);
    return Number.isSafeInteger(maxTenths*6000) && Number.isSafeInteger((balance*10-stake*10)+maxTenths);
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
    const rate=record.legacy?legacyTenths[risk][picks.length][hits]*10:tables[risk][picks.length][hits];
    // The 10-Gold stake step makes every credit exact in tenths of Gold.
    const tenths=stake/10*rate;
    return {record,hits,rate,returned:tenths/10,net:(tenths-stake*10)/10};
  }
  function draw(stake,risk,picks,balance){
    if(!allowed(stake,risk,picks,balance)) return null;
    return score({id:"keno-"+crypto.randomUUID(),stake,risk,picks:[...picks],draw:sample()});
  }
  // Saved results are display-only. Reject records without a matching ledger entry.
  function restore(raw,journal){
    if(!raw || typeof raw.id!=="string" || !/^(?:keno-)?[a-f0-9-]{36}$/.test(raw.id) ||
      !allowed(raw.stake,raw.risk,raw.picks,raw.stake) || !valid(raw.draw) || raw.draw.length!==10) return null;
    const {id,stake,risk,picks,draw}=raw;
    const ticket={id,stake,risk,picks,draw};
    if(!id.startsWith("keno-")) ticket.legacy=true;
    return journal?.["round:"+id]===score(ticket).net ? ticket : null;
  }
  return {sample,payouts,allowed,draw,restore,score};
})();
if(typeof module!=="undefined") module.exports=Keno;
