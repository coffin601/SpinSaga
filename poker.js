// Three-card hands use the same card IDs as Blackjack (ace first in each suit).
const Poker = (() => {
  const faces=["","","2","3","4","5","6","7","8","9","10","J","Q","K","A"];
  const bonus=[0,0,0,1,4,5], pairPlus=[0,1,3,6,30,40];

  function rank(cards) {
    const [a,b,c]=cards.map(n=>n%13===0 ? 14 : n%13+1).sort((x,y)=>y-x);
    const flush=cards.every(n=>Math.floor(n/13)===Math.floor(cards[0]/13));
    const straight=a===14 && b===3 && c===2 ? 3 : a===b+1 && b===c+1 ? a : 0;
    let type, key, label;
    if (straight) {
      type=flush?5:3;
      key=[straight];
      label=flush?"Straight flush":"Straight";
    } else if (a===c) {
      type=4;
      key=[a];
      label="Three of a kind";
    } else if (a===b || b===c) {
      type=1;
      key=[b,a===b?c:a];
      label="Pair of "+({11:"jacks",12:"queens",13:"kings",14:"aces"}[b] || b+"s");
    } else {
      type=flush?2:0;
      key=[a,b,c];
      label=flush?"Flush":faces[a]+" high";
    }
    // Fixed-width base-15 digits let equal ranks compare all their kickers.
    const value=((type*15+key[0])*15+(key[1]||0))*15+(key[2]||0);
    return {type,value,label,qualifies:type>0 || a>=12};
  }

  function validBet(ante,side,funds) {
    return Number.isSafeInteger(ante) && ante>=1 && Number.isSafeInteger(side) && side>=0 &&
      2*ante+side<=funds && Number.isSafeInteger((9*ante+41*side)*60000);
  }
  function deal(ante,side,funds) {
    if (!validBet(ante,side,funds)) return null;
    // Partial Fisher-Yates. Reject the incomplete tail of each random range.
    const deck=Array.from({length:52},(_,i)=>i), u=new Uint32Array(1);
    for (let i=0;i<6;i++) {
      const n=52-i,limit=Math.floor(4294967296/n)*n;
      do {crypto.getRandomValues(u)} while (u[0]>=limit);
      const j=i+u[0]%n;
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return replay({id:crypto.randomUUID(),ante,side,cards:deck.slice(0,6)});
  }

  function replay(raw) {
    const {id,ante,side,cards}=raw;
    const player=[cards[0],cards[2],cards[4]], dealer=[cards[1],cards[3],cards[5]];
    // The matching Play amount is held up front so leaving the table cannot
    // make Play unaffordable. A fold releases that amount in full.
    return {record:{id,ante,side,cards},stake:ante*2+side,over:false,player,dealer,hand:rank(player)};
  }
  function pending(raw,journal) {
    if (!raw || typeof raw.id!=="string" || !/^[a-f0-9-]{36}$/.test(raw.id) ||
        Object.hasOwn(journal||{},"round:"+raw.id) || !validBet(raw.ante,raw.side,Infinity) ||
        !Array.isArray(raw.cards) || raw.cards.length!==6 || new Set(raw.cards).size!==6 ||
        !raw.cards.every(c=>Number.isInteger(c) && c>=0 && c<52)) return null;
    const r=replay(raw);
    return {...r.record,stake:r.stake};
  }
  function advance(round,action,funds) {
    if (!round || round.over || !["play","fold"].includes(action) || round.stake>funds) return null;
    const {ante,side}=round.record, {type,value}=round.hand;
    const opponent=rank(round.dealer);
    const folded=action==="fold";
    const outcome=folded?"Folded":!opponent.qualifies?"Dealer not qualified":
      value>opponent.value?"You win":value===opponent.value?"Push":"Dealer wins";
    const main=folded?ante:!opponent.qualifies?3*ante:value>opponent.value?4*ante:
      value===opponent.value?2*ante:0;
    const extra=folded?0:bonus[type]*ante;
    const pairReturn=!folded && type>0 ? side*(1+pairPlus[type]) : 0;
    const returned=main+extra+pairReturn;
    return {...round,over:true,opponent,folded,outcome,extra,pairReturn,returned,net:returned-round.stake};
  }
  return {rank,validBet,deal,replay,pending,advance};
})();
if (typeof module!=="undefined") module.exports=Poker;
