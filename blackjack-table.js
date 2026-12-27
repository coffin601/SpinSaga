function mountBlackjack({available,pending,commit}) {
  const $=id=>document.getElementById(id);
  const table=$("blackjack-table"), amount=$("bj-amount"), open=$("bj-open");
  const chips=table.querySelectorAll("[data-chip]"), moves=table.querySelectorAll("[data-move]");
  const gold=n=>n.toLocaleString("en-US")+" Gold";
  let current=null, source=null, busy=false, dealDelay=false;
  const ranks=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  const suits=["spades","hearts","diamonds","clubs"];
  const pips=[
    [],[5],[1,9],[1,5,9],[0,2,8,10],[0,2,5,8,10],
    [0,2,4,6,8,10],[0,2,3,4,6,8,10],[0,2,3,4,6,7,8,10],
    [0,2,11,12,5,13,14,8,10],[0,2,11,12,3,7,13,14,8,10]
  ];
  const coords=[[0,0],[50,0],[100,0],[50,25],[0,50],[50,50],[100,50],[50,75],[0,100],[50,100],[100,100],[0,33],[100,33],[0,67],[100,67]];
  function card(c,animation,index) {
    const attr='style="--order:'+index+'" class="bj-card '+animation;
    if (c===null) return '<div '+attr+' bj-back" role="img" aria-label="Face down"></div>';
    const s=Math.floor(c/13), rank=ranks[c%13], icon="&#"+[9824,9829,9830,9827][s]+";";
    const corner='<span>'+rank+'<small>'+icon+'</small></span>';
    const center=+rank ? '<div class="bj-pips">'+pips[+rank].map(i=>{
      const [x,y]=coords[i];
      return '<i style="left:'+x+'%;top:'+y+'%;rotate:'+(y>50?180:0)+'deg">'+icon+'</i>';
    }).join("")+'</div>' : '<b class="bj-face">'+(rank==="A"?icon:"&#"+({J:9822,Q:9819,K:9818})[rank]+";")+'</b>';
    return '<div '+attr+(s===1||s===2?' red':'')+'" role="img" aria-label="'+rank+' of '+suits[s]+'">'+corner+center+corner+'</div>';
  }
  function stack(cards,old,initial) {
    const n=cards.length;
    return '<div class="bj-cards" style="--overlap-n:'+Math.min(.89,Math.max(.18,1-2.15/Math.max(1,n-1)))+'">'+
      cards.map((c,i)=>card(c,initial?"bj-draw":old?.[i]===null?"bj-turn":i>=(old?.length||0)?"bj-draw":"",initial?i:Math.max(0,i-1))).join("")+'</div>';
  }
  function score(list) {
    const {soft,total}=Blackjack.score(list);
    return (soft && total<21?"Soft ":"")+total;
  }
  function message(r) {
    if (!r) return "Place your bet";
    if (!r.over) return r.hands.length===1?"Your move":"Playing hand "+(r.active+1)+" of 2";
    const result=r.hands[0].result;
    const label=r.hands.length>1?"Round complete":result==="Loss" && r.dealer.length===2 && Blackjack.score(r.dealer).total===21?"Dealer blackjack":
      ({Loss:"Dealer wins",Win:"You win",Bust:"Bust",Blackjack:"Blackjack!",Push:"Push"})[result];
    return label+"  "+(r.net===0?"\u00b7 Even":(r.net>0?"+":"\u2212")+gold(Math.abs(r.net)));
  }
  function paint(r,previous) {
    const live=r&&!r.over, initial=!previous || previous.over;
    current=r;
    table.dataset.phase=!r?"ready":live?"live":r.net>0?"win":r.net<0?"loss":"push";
    const dealer=!r?[null,null]:live?[r.dealer[0],null]:r.dealer;
    const dealerTotal=!r?"":live?ranks[r.dealer[0]%13]:score(dealer);
    $("bj-dealer").innerHTML='<div class="bj-label">Dealer '+(r?'<b>'+dealerTotal+'</b>':'')+'</div>'+
      stack(dealer,previous&&!previous.over?[previous.dealer[0],null]:null,initial);
    $("bj-status").textContent=message(r);
    const player=$("bj-player");
    player.classList.toggle("bj-pair",r?.hands.length===2);
    player.innerHTML=!r?'<div class="bj-empty" aria-hidden="true"><i></i><i></i></div>':
      r.hands.map((h,i)=>{
        const split=r.hands.length===2;
        const label=(split?"Hand "+(i+1)+" &middot; "+gold(h.bet):"You");
        return '<div class="bj-hand '+(live && i===r.active?"active":"")+'">'+
          stack(h.cards,previous?.hands[i]?.cards,initial)+
          '<div class="bj-label">'+label+' <b>'+score(h.cards)+'</b>'+(split && h.result?" "+h.result:"")+'</div></div>';
      }).join("");
    $("bj-betting").hidden=!!live;
    $("bj-playing").hidden=!live;
    if (live) $("bj-stake").textContent=gold(r.stake);
    $("bj-deal").textContent=r?"Deal again":"Deal";
    controls();
  }
  function controls() {
    const wallet=available(), bet=amount.valueAsNumber;
    const live=current&&!current.over;
    const help=$("bj-help");
    if (live) {
      for (const button of moves) button.disabled=!Blackjack.can(current,button.dataset.move,wallet+current.stake);
      help.textContent=wallet<current.hands[current.active].bet?"Double and split require another matching bet.":"Your bet is reserved until the round ends.";
    } else {
      $("bj-deal").disabled=dealDelay || !Blackjack.validBet(bet,wallet);
      for (const chip of chips) {
        chip.disabled=+chip.dataset.chip>wallet;
        chip.setAttribute("aria-pressed",String(bet===+chip.dataset.chip));
      }
      help.textContent=wallet<2?"Earn at least 2 Gold from Quest playtime to deal.":bet>wallet?"Your available balance is "+gold(wallet)+".":
        !Blackjack.validBet(bet,wallet)?"Enter an even amount of at least 2 Gold.":
        current?"Wagered "+gold(current.stake)+" \u00b7 Returned "+gold(current.returned):"Choose a chip or enter an even amount of Gold.";
    }
  }
  function refresh() {
    const raw=pending();
    open.textContent=raw?"Resume hand":"Play now";
    open.setAttribute("aria-label",raw?"Resume Blackjack":"Play Blackjack");
    if (table.hidden || busy) return;
    if (source!==raw) {
      source=raw;
      paint(raw?Blackjack.replay(raw):null);
    } else controls();
  }
  function hide() {
    table.hidden=true;
    $("bj-heading").hidden=true;
    $("casino-title").hidden=false;
  }
  open.onclick=()=>{
    $("casino-lobby").hidden=true;
    $("casino-title").hidden=true;
    $("bj-heading").hidden=false;
    table.hidden=false;
    $("view-casino").scrollTop=0;
    source=pending();
    if (source) amount.value=source.bet;
    else if (amount.valueAsNumber>available() && available()>=2) amount.value=2;
    paint(source?Blackjack.replay(source):null);
    $("bj-back").focus({preventScroll:true});
  };
  $("bj-back").onclick=()=>{
    hide();
    $("casino-lobby").hidden=false;
    $("view-casino").scrollTop=0;
    open.focus({preventScroll:true});
  };
  amount.oninput=controls;
  for (const chip of chips) chip.onclick=()=>{amount.value=chip.dataset.chip;controls();};
  function act(action) {
    if (busy || table.hidden || source!==pending()) return;
    busy=true;
    try {
      const r=commit(action,amount.valueAsNumber);
      if (!r) { $("bj-help").textContent="Could not save this move. Check your balance and reload.";return; }
      source=pending();
      // A second tap on a final move must not accidentally fund a new hand.
      if (r.over) {
        dealDelay=true;
        setTimeout(()=>{ dealDelay=false; controls(); },550);
      }
      paint(r,current);
      if (action==="deal" && !r.over) {
        const target=moves[0];
        if (!target.disabled) target.focus({preventScroll:true});
      }
    } finally { busy=false; }
  }
  $("bj-deal").onclick=()=>act("deal");
  for (const button of moves) button.onclick=()=>act(button.dataset.move);
  return {hide,refresh};
}
