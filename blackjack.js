// A pending round is replayed from its original shoe and decisions. Neither a
// reload nor a second tab can draw a fresh hole card for an existing wager.
const Blackjack = (() => {
  const shoeSize = 6*52;
  const rank = c => c % 13;
  const points = c => Math.min(10,rank(c)+1);
  function score(cards) {
    let total = cards.reduce((s,c)=>s+points(c),0);
    const soft = total<=11 && cards.some(c=>rank(c)===0);
    return {total:total+(soft?10:0), soft};
  }
  const total = cards => score(cards).total;
  function shuffle() {
    const shoe = Array.from({length:shoeSize},(_,i)=>i%52);
    const random = new Uint32Array(1);
    for (let i=shoe.length-1; i>0; i--) {
      const n=i+1, limit=Math.floor(4294967296/n)*n;
      do { crypto.getRandomValues(random); } while (random[0]>=limit);
      const j=random[0]%n;
      [shoe[i],shoe[j]]=[shoe[j],shoe[i]];
    }
    return shoe;
  }
  function validBet(bet,funds) {
    return Number.isSafeInteger(bet) && bet>=2 && bet%2===0 && bet<=funds &&
      Number.isSafeInteger(bet*10*60000);
  }
  function can(round,action,funds) {
    if (!round || round.over) return false;
    if (action==="stand" || action==="hit") return true;
    const hand=round.hands[round.active];
    const stake=round.stake+hand.bet;
    if (hand.cards.length!==2 || funds<stake || !Number.isSafeInteger(stake*60000)) return false;
    if (action==="double") return true;
    if (action!=="split" || points(hand.cards[0])!==points(hand.cards[1])) return false;
    // Even a long run of re-splits must leave enough cards to finish the
    // remaining hands and dealer. Each card adds at least one hard point.
    const played=round.hands.slice(0,round.active).reduce((n,h)=>n+h.cards.length,0);
    const remainingHands=round.hands.length-round.active+1;
    return played+21*remainingHands+17<=shoeSize;
  }
  function replay(record) {
    const {shoe,bet,moves}=record;
    let cursor=0;
    const draw=()=>shoe[cursor++];
    const hand={cards:[draw()],bet};
    const dealer=[draw()];
    hand.cards.push(draw());
    dealer.push(draw());
    const hands=[hand];
    const r={dealer,hands,active:0,stake:bet,record,over:false};
    const natural=total(hand.cards)===21, dealerNatural=total(dealer)===21;
    if (natural || dealerNatural) r.active=1;
    for (const action of moves) {
      if (r.active>=hands.length || !can(r,action,Infinity)) return null;
      const h=hands[r.active];
      if (action==="split") {
        // Play the new hand immediately after its sibling, before any
        // waiting hands. The same draw and turn rules apply to split aces.
        hands.splice(r.active+1,0,{cards:[h.cards.pop()],bet});
        r.stake+=bet;
      } else {
        if (action==="double") {
          r.stake+=h.bet;
          h.bet*=2;
        }
        if (action!=="stand") h.cards.push(draw());
        if (action!=="hit") r.active++;
      }
      // Each waiting hand receives its next card only when its turn starts.
      while (r.active<hands.length) {
        const next=hands[r.active].cards;
        if (next.length===1) next.push(draw());
        if (total(next)<21) break;
        r.active++;
      }
    }
    if (r.active<hands.length) return r;
    r.over=true;
    if (!natural && hands.some(h=>total(h.cards)<=21)) {
      while (total(dealer)<17) dealer.push(draw());
    }
    const d=total(dealer);
    r.returned=0;
    for (const h of hands) {
      const p=total(h.cards);
      const result=p>21?"Bust":natural && !dealerNatural?"Blackjack":
        d>21 || p>d?"Win":p===d?"Push":"Loss";
      h.result=result;
      h.returned=h.bet*({Bust:0,Blackjack:2.5,Win:2,Push:1,Loss:0})[result];
      r.returned+=h.returned;
    }
    r.net=r.returned-r.stake;
    return r;
  }
  function deal(bet,funds) {
    if (!validBet(bet,funds)) return null;
    return replay({id:crypto.randomUUID(),bet,shoe:shuffle(),moves:[]});
  }
  function advance(r,action,funds) {
    if (!can(r,action,funds)) return null;
    return replay({...r.record,moves:[...r.record.moves,action]});
  }
  function pending(raw,journal) {
    if (!raw || typeof raw.id!=="string" || !/^[a-f0-9-]{36}$/.test(raw.id) ||
        Object.hasOwn(journal||{},"round:"+raw.id) || !validBet(raw.bet,Infinity) ||
        !Array.isArray(raw.moves) || raw.moves.length>shoeSize ||
        !Array.isArray(raw.shoe) || raw.shoe.length!==shoeSize) return null;
    const counts=Array(52).fill(0);
    for (const c of raw.shoe) {
      if (!Number.isInteger(c) || c<0 || c>=52 || ++counts[c]>6) return null;
    }
    const {id,bet,shoe,moves}=raw;
    const r=replay({id,bet,shoe,moves});
    return r && !r.over ? {...r.record,stake:r.stake} : null;
  }
  return {score,deal,advance,can,validBet,pending,replay};
})();
if (typeof module!=="undefined") module.exports=Blackjack;
