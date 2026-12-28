function mountCardTable({poker=false,available,pending,commit,refreshWallet}) {
  const $=id=>document.getElementById(id);
  const field=name=>$((poker?"pk-":"bj-")+name);
  const game=poker?Poker:Blackjack, title=poker?"3 Card Poker":"Blackjack";
  const side=poker?field("side"):null;
  const pairBet=()=>side && (side.value || side.validity.badInput) ? side.valueAsNumber : 0;
  const table=$(poker?"poker-table":"blackjack-table"), amount=field("amount"), open=field("open");
  const moves=table.querySelectorAll("[data-move]"), deal=field("deal");
  const gold=n=>n.toLocaleString("en-US")+" Gold";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const dealerCat=typeof DealerCat==="undefined" ? {play(){}} : DealerCat.mount(table,reduced);
  let current=null, source=null, busy=false, generation=0, dealDelay=false;
  const ranks=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  const suits=["spades","hearts","diamonds","clubs"];
  const pips=[
    [],[5],[1,9],[1,5,9],[0,2,8,10],[0,2,5,8,10],
    [0,2,4,6,8,10],[0,2,3,4,6,8,10],[0,2,3,4,6,7,8,10],
    [0,2,11,12,5,13,14,8,10],[0,2,11,12,3,7,13,14,8,10]
  ];
  const coords=[[0,0],[50,0],[100,0],[50,25],[0,50],[50,50],[100,50],[50,75],[0,100],[50,100],[100,100],[0,33],[100,33],[0,67],[100,67]];

  function card(c) {
    const back='<div class="bj-back"></div>';
    if (c===null) return '<div class="bj-card" role="img" aria-label="Face down">'+back+'</div>';
    const s=Math.floor(c/13), rank=ranks[c%13], icon="&#"+[9824,9829,9830,9827][s]+";";
    const corner='<span>'+rank+'<small>'+icon+'</small></span>';
    const center=+rank ? '<div class="bj-pips">'+pips[+rank].map(i=>{
      const [x,y]=coords[i];
      return '<i style="left:'+x+'%;top:'+y+'%;rotate:'+(y>50?180:0)+'deg">'+icon+'</i>';
    }).join("")+'</div>' : '<b class="bj-face">'+(rank==="A"?icon:"&#"+({J:9822,Q:9819,K:9818})[rank]+";")+'</b>';
    return '<div class="bj-card" role="img" aria-label="'+rank+' of '+suits[s]+'">'+
      '<div class="bj-front'+(s===1||s===2?' red':'')+(rank==="10"?' ten':'')+'">'+corner+center+corner+'</div>'+back+'</div>';
  }
  function stack(cards) {
    const overlap=Math.min(.89,Math.max(-.075,1-2.15/Math.max(1,cards.length-1)));
    return '<div class="bj-cards" style="--overlap-n:'+overlap+'">'+cards.map(card).join("")+'</div>';
  }
  function score(list) {
    const {soft,total}=Blackjack.score(list);
    return (soft && total<21?"Soft ":"")+total;
  }
  function message(r) {
    if (poker) {
      if (!r) return "Place your ante";
      if (!r.over) return "Play or fold?";
      return r.outcome+" "+(r.net===0?"\u00b7 Even":(r.net>0?"+":"\u2212")+gold(Math.abs(r.net)));
    }
    if (!r) return "Place your bet";
    if (!r.over) return r.hands.length===1?"Your move":"Playing hand "+(r.active+1)+" of "+r.hands.length;
    const result=r.hands[0].result;
    const label=r.hands.length>1?"Round complete":result==="Loss" && r.dealer.length===2 && Blackjack.score(r.dealer).total===21?"Dealer blackjack":
      ({Loss:"Dealer wins",Win:"You win",Bust:"Bust",Blackjack:"Blackjack!",Push:"Push"})[result];
    return label+"  "+(r.net===0?"\u00b7 Even":(r.net>0?"+":"\u2212")+gold(Math.abs(r.net)));
  }

  function renderCards(r) {
    if (poker) {
      const visible=r?.over && !r.folded;
      const label=visible?'<b>'+r.opponent.label+'</b>':"";
      field("dealer").innerHTML='<div class="bj-label">Dealer '+label+'</div>'+
        stack(visible?r.dealer:[null,null,null]);
      const empty='<div class="bj-empty" aria-hidden="true"><i></i><i></i><i></i></div>';
      field("player").innerHTML='<div class="bj-hand'+(r&&!r.over?' active':'')+'">'+
        (r?stack(r.player):empty)+'<div class="bj-label">You'+
        (r?'<b>'+r.hand.label+'</b>':'')+'</div></div>';
      return;
    }
    const live=r&&!r.over;
    const dealer=!r?[null,null]:live?[r.dealer[0],null]:r.dealer;
    const dealerTotal=!r?"":live?ranks[r.dealer[0]%13]:score(dealer);
    field("dealer").innerHTML='<div class="bj-label">Dealer '+(r?'<b>'+dealerTotal+'</b>':'')+'</div>'+stack(dealer);
    const player=field("player");
    player.classList.toggle("bj-pair",r?.hands.length>1);
    player.innerHTML=!r?'<div class="bj-hand"><div class="bj-empty" aria-hidden="true"><i></i><i></i></div><div class="bj-label">You</div></div>':
      r.hands.map((h,i)=>{
        const split=r.hands.length>1;
        const label=split?"Hand "+(i+1)+" &middot; "+gold(h.bet):"You";
        return '<div class="bj-hand '+(live && i===r.active?"active":"")+'">'+stack(h.cards)+
          '<div class="bj-label"><span>'+label+'</span><b>'+score(h.cards)+'</b>'+
          (split && h.result?'<span class="bj-result">'+h.result+'</span>':"")+'</div></div>';
      }).join("");
  }

  function pokerControls(wallet,ante,live,help) {
    side.disabled=busy;
    if (live) {
      const {ante,side}=current.record;
      field("stake").textContent=gold(ante+side);
      for (const button of moves) button.disabled=busy;
      moves[0].textContent="Play "+gold(ante);
      help.textContent=gold(ante)+" held for Play. Fold releases it and loses "+
        gold(ante+side)+(side?" including Pair Plus.":".");
      return;
    }
    const plus=pairBet(), required=2*ante+plus;
    const valid=Poker.validBet(ante,plus,wallet);
    const badAnte=amount.validity.badInput || (amount.value!=="" && (!Number.isSafeInteger(ante) || ante<1));
    const badSide=!Number.isSafeInteger(plus) || plus<0;
    amount.setAttribute("aria-invalid",String(badAnte || required>wallet));
    side.setAttribute("aria-invalid",String(badSide));
    deal.querySelector("span").textContent=current?"Deal again":"Deal";
    deal.disabled=busy || dealDelay || !valid;
    if (current) {
      const parts=["Returned "+gold(current.returned)];
      if (current.extra) parts.push("Ante bonus +"+gold(current.extra));
      if (current.record.side) parts.push("Pair Plus "+(current.pairReturn?
        "+"+gold(current.pairReturn-current.record.side):"\u2212"+gold(current.record.side)));
      if (current.folded) parts.push("Play bet released");
      help.textContent=parts.join(" \u00b7 ");
      return;
    }
    help.textContent=badAnte || badSide?"Use whole Gold. Minimum ante is 1, Pair Plus is optional.":
      wallet<2?"Earn at least 2 Gold from quest playtime to deal.":
      required>wallet?"You need "+gold(required)+" including the matching Play bet.":
      valid?"Deal holds "+gold(required)+", including "+gold(ante)+" for Play.":
      amount.value?"Enter a smaller bet.":"Deal holds twice your ante plus any optional Pair Plus bet.";
  }
  function controls() {
    const wallet=available(), bet=amount.valueAsNumber;
    const live=current&&!current.over;
    const help=field("help");
    field("betting").hidden=!!live;
    field("playing").hidden=!live;
    amount.disabled=busy;
    if (poker) return pokerControls(wallet,bet,live,help);
    if (live) {
      field("stake").textContent=gold(current.stake);
      for (const button of moves) button.disabled=busy || !Blackjack.can(current,button.dataset.move,wallet+current.stake);
      help.textContent=wallet<current.hands[current.active].bet?"Double and split need another matching bet.":"";
    } else {
      deal.querySelector("span").textContent=current?"Deal again":"Deal";
      deal.disabled=busy || dealDelay || !Blackjack.validBet(bet,wallet);
      const invalid=amount.value!=="" && !Blackjack.validBet(bet,wallet);
      amount.setAttribute("aria-invalid",String(invalid));
      help.textContent=wallet<2?"Earn at least 2 Gold from Quest playtime to deal.":bet>wallet?"Your available balance is "+gold(wallet)+".":
        invalid?"Enter an even amount of at least 2 Gold.":
        current?"Wagered "+gold(current.stake)+" \u00b7 Returned "+gold(current.returned):"Even bets from 2 Gold";
    }
  }
  function finish(r) {
    current=r;
    table.dataset.phase=!r?"ready":!r.over?"live":r.net>0?"win":r.net<0?"loss":"push";
    field("status").textContent=message(r);
    controls();
  }

  // Track the old card positions so a hit or split slides the existing cards
  // into their new slots, including the second original card of a split pair.
  const cards=el=>Array.from(el.querySelectorAll(".bj-card"));
  const positions=el=>cards(el).map(card=>card.getBoundingClientRect());
  async function animateRound(r,action) {
    const initial=action==="deal";
    const before=initial?[]:Array.from(field("player").children,positions);
    const dealerBefore=initial?[]:positions(field("dealer"));
    if (action==="split") before.splice(current.active+1,0,before[current.active].splice(1));
    renderCards(r);
    if (reduced.matches || !table.animate) return;
    const cat=table.querySelector(".bj-portrait").getBoundingClientRect();
    const animations=[];
    const animate=(el,frames,duration,delay=0)=>{
      const a=el.animate(frames,{duration,delay,fill:"backwards",easing:"cubic-bezier(.22,.74,.22,1)"});
      animations.push(a.finished.catch(()=>{}));
    };
    function slide(el,old,delay) {
      const next=el.getBoundingClientRect();
      if (old) {
        const x=old.left-next.left, y=old.top-next.top;
        if (Math.abs(x)+Math.abs(y)>1) animate(el,[{translate:x+"px "+y+"px"},{translate:"0 0"}],285);
      } else {
        const x=cat.left+cat.width*.82-next.left-next.width/2;
        const y=cat.bottom-next.top-next.height*.5;
        animate(el,[
          {opacity:0,translate:x+"px "+y+"px",rotate:"15deg",scale:.74},
          {opacity:1,offset:.26},
          {opacity:1,translate:"0 0",rotate:"0deg",scale:1}
        ],405,delay);
      }
    }
    let playerEnd=0;
    Array.from(field("player").children).forEach((hand,h)=>{
      cards(hand).forEach((el,i)=>{
        const old=before[h]?.[i], delay=initial?i*240:playerEnd;
        slide(el,old,delay);
        if (!old) playerEnd=delay+310;
      });
      if (playerEnd) animate(hand.querySelector(".bj-label"),[{opacity:0},{opacity:1}],150,playerEnd);
    });
    const dealer=cards(field("dealer"));
    const reveal=initial?740:playerEnd;
    dealer.forEach((el,i)=>{
      if (poker || i<2) slide(el,dealerBefore[i],120+i*240);
      else slide(el,null,reveal+330+(i-2)*275);
      if (r.over && (poker?!r.folded:i===1)) {
        animate(el,[{transform:"perspective(650px) rotateY(180deg)"},
          {transform:"perspective(650px) rotateY(90deg) scale(1.07)",offset:.49},
          {transform:"perspective(650px) rotateY(0deg)"}],465,reveal+(poker?i*155:0));
      }
    });
    if (initial || r.over) {
      const delay=poker?(initial?630:550):r.over?reveal+310+(dealer.length-2)*275:390;
      animate(field("dealer").querySelector(".bj-label"),[{opacity:0},{opacity:1}],170,delay);
    }
    await Promise.all(animations);
  }
  function refresh() {
    const raw=pending();
    open.textContent=raw?"Resume hand":"Play now";
    open.setAttribute("aria-label",(raw?"Resume ":"Play ")+title);
    if (table.hidden || busy) return;
    if (source!==raw) {
      source=raw;
      const r=raw?game.replay(raw):null;
      renderCards(r);
      finish(r);
    } else controls();
  }
  function hide() {
    generation++;
    busy=false;
    table.hidden=true;
    field("heading").hidden=true;
    $("casino-title").hidden=false;
    refreshWallet();
  }
  open.onclick=()=>{
    $("casino-lobby").hidden=true;
    $("casino-title").hidden=true;
    field("heading").hidden=false;
    table.hidden=false;
    $("view-casino").scrollTop=0;
    source=pending();
    dealerCat.play("hello");
    if (source) {
      amount.value=poker?source.ante:source.bet;
      if (poker) side.value=source.side || "";
    }
    const r=source?game.replay(source):null;
    renderCards(r);
    finish(r);
    field("back").focus({preventScroll:true});
  };
  field("back").onclick=()=>{
    hide();
    $("casino-lobby").hidden=false;
    $("view-casino").scrollTop=0;
    open.focus({preventScroll:true});
  };
  if (!poker) amount.oninput=controls;
  else {
    // Keep the result on the felt while switching the helper back to bet validation.
    amount.oninput=side.oninput=()=>{
      if (current?.over) current=null;
      controls();
    };
  }
  async function act(action) {
    if (busy || table.hidden || source!==pending() || (action==="deal" && deal.disabled)) return;
    const turn=++generation;
    busy=true;
    let r;
    try {
      r=commit(action,amount.valueAsNumber,pairBet());
      if (!r) return;
      source=pending();
      controls();
      table.dataset.phase="moving";
      field("status").textContent=action==="deal"?"Dealing":action==="split"?"Splitting":r.folded?"Folding":r.over?"Revealing hand":"Drawing";
      dealerCat.play("cards");
      await animateRound(r,action);
    } finally {
      if (generation===turn) {
        busy=false;
        if (r && source!==pending()) {
          refreshWallet();
          return;
        }
        if (r) {
          // Also guard against a second tap when motion is disabled.
          if (r.over) {
            dealDelay=true;
            setTimeout(()=>{ dealDelay=false; if (!table.hidden) controls(); },320);
          }
          finish(r);
          if (r.over) dealerCat.play(table.dataset.phase);
          refreshWallet();
          if (!reduced.matches && table.animate) {
            field("status").animate([{opacity:0,transform:"translateY(5px)"},{opacity:1,transform:"none"}],240);
          }
          if (!r.over && action==="deal" && $("view-casino").hidden===false) moves[0].focus({preventScroll:true});
        } else field("help").textContent="Could not save this move. Check your balance and reload.";
      }
    }
  }
  deal.onclick=()=>act("deal");
  for (const button of moves) button.onclick=()=>act(button.dataset.move);
  return {hide,refresh,animating:()=>busy};
}
