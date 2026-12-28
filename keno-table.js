function mountKeno({available,last,commit,refreshWallet}) {
  const $=id=>document.getElementById(id), el=id=>$("kn-"+id);
  const table=$("keno-table"), view=$("view-casino"), open=el("open"), play=el("play");
  const amount=el("amount"),risk=el("risk"),count=el("count"), grid=el("grid");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const cat=DealerCat.mount(table,reduced);
  const gold=n=>n.toLocaleString("en-US")+" Gold";
  const times=rate=>(rate/100).toLocaleString("en-US")+"\u00d7";
  const label=n=>n+" hit"+(n===1?"":"s");
  const picks=new Set();
  let auto=false, series=null, drawing=false, timer=0, shown=null, source=null;
  let payline=[], selectedRate=null, shownCount=0, error="";
  const cells=Array.from({length:40},(_,i)=>{
    const button=document.createElement("button");
    button.type="button";
    button.textContent=i+1;
    button.onclick=()=>{
      if (series) return;
      if (picks.has(i+1)) picks.delete(i+1);
      else if (picks.size<10) picks.add(i+1);
      else return;
      edit();
    };
    grid.append(button);
    return button;
  });
  const balls=Array.from({length:10},()=>{
    const slot=document.createElement("span");
    el("balls").append(slot);
    return slot;
  });
  function showOdds(index) {
    const row=payline[index], info=el("odds");
    if (!row) {
      info.textContent="10 numbers drawn from 40";
      return;
    }
    const outTenths=amount.valueAsNumber/10*row.rate;
    const chance=(100*row.probability).toLocaleString("en-US",{maximumSignificantDigits:4});
    info.textContent=(shown?.record.legacy?"Next draw \u00b7 ":"")+label(row.hits)+" \u00b7 "+chance+"% chance \u00b7 "+
      (amount.valueAsNumber>0 && Number.isSafeInteger(outTenths) && amount.valueAsNumber%10===0?
        gold(outTenths/10)+" returned":times(row.rate)+" return");
  }
  function payTable() {
    payline=Keno.payouts(risk.value,picks.size);
    selectedRate=shown?shown.hits:payline.length-1;
    const pays=el("pays");
    pays.replaceChildren();
    pays.hidden=!payline.length;
    pays.style.setProperty("--spots",payline.length);
    for(const row of payline){
      const button=document.createElement("button");
      button.type="button";
      button.disabled=drawing;
      button.setAttribute("aria-label",label(row.hits)+", "+times(row.rate)+" return");
      button.innerHTML="<span>"+label(row.hits)+"</span><b>"+times(row.rate)+"</b>";
      button.classList.toggle("kn-paid",!!shown && !shown.record.legacy && shown.hits===row.hits);
      button.onpointerenter=button.onfocus=()=>showOdds(row.hits);
      button.onpointerleave=button.onblur=()=>showOdds(selectedRate);
      button.onclick=()=>{ selectedRate=row.hits; showOdds(selectedRate); };
      pays.append(button);
    }
    showOdds(selectedRate);
  }
  function board() {
    const drawn=shown?.record.draw.slice(0,shownCount)||[];
    const hits=drawn.filter(n=>picks.has(n)).length;
    el("hits").textContent=label(hits);
    el("selected").textContent=picks.size?picks.size+" / 10 picked":"Pick 1 to 10 numbers";
    cells.forEach((cell,i)=>{
      const picked=picks.has(i+1),found=drawn.includes(i+1);
      cell.classList.toggle("kn-hit",found && picked);
      cell.classList.toggle("kn-miss",found && !picked);
      cell.setAttribute("aria-pressed",String(picked));
      cell.setAttribute("aria-label",String(i+1)+(found?(picked?", matched":", drawn"):""));
      cell.disabled=!!series || (picks.size===10 && !picked);
    });
    balls.forEach((ball,i)=>{
      if (!drawn[i]) {
        ball.textContent="";
        ball.className="";
      } else if (!ball.textContent) {
        ball.textContent=drawn[i];
        ball.className=picks.has(drawn[i])?"kn-match":"kn-ball";
      }
    });
    const status=el("status");
    if (drawing) status.textContent="Drawing "+shownCount+" of 10";
    else if (shown) {
      const net=shown.net;
      status.textContent=(shown.record.legacy?"Previous rates \u00b7 ":"")+(net===0?"Even":(net>0?"+":"\u2212")+gold(Math.abs(net)))+
        " \u00b7 "+times(shown.rate)+" \u00b7 "+gold(shown.returned)+" returned";
    } else status.textContent=picks.size?"Payouts by hits":"Choose numbers to see payouts";
    table.dataset.phase=drawing?"drawing":!shown?"ready":shown.net>0?"win":shown.net<0?"loss":"push";
  }
  function controls(){
    const stake=amount.valueAsNumber, funds=available(), rounds=auto?Number(count.value):1;
    const locked=!!series, valid=(!auto || [2,3,5,10].includes(rounds)) &&
      Keno.allowed(stake,risk.value,[...picks],funds);
    const bad=amount.validity.badInput || (amount.value!=="" &&
      (!Number.isSafeInteger(stake) || stake<10 || stake%10!==0 || stake>funds));
    amount.setAttribute("aria-invalid",String(bad));
    for (const node of [amount,risk,count,el("random"),el("auto"),el("manual")]) node.disabled=locked;
    el("half").disabled=locked || !Number.isSafeInteger(stake) || stake<20;
    el("double").disabled=locked || !Number.isSafeInteger(stake) || stake<10 || stake*2>funds;
    el("clear").disabled=locked || !picks.size;
    el("count-label").hidden=!auto;
    el("manual").setAttribute("aria-pressed",String(!auto));
    el("auto").setAttribute("aria-pressed",String(auto));
    play.disabled=locked ? !series.remaining : !valid || stake*rounds>funds;
    play.textContent=locked ? (series.remaining?"Stop Auto":"Drawing\u2026") : auto?"Play "+rounds+" draws":"Play";
    play.classList.toggle("kn-stop",!!series?.remaining);
    let help="Bet in steps of 10 Gold.";
    if (locked) help=series.auto?"Draw "+series.index+" of "+series.total+" \u00b7 "+gold(series.stake)+" each":"Bet "+gold(series.stake);
    else if (funds<10) help="Earn at least 10 Gold from quests.";
    else if (stake>funds) help="Available balance: "+gold(funds);
    else if (bad) help="Enter a multiple of 10 Gold.";
    else if (stake && !picks.size) help="Pick at least one number.";
    else if (valid && auto) help=stake*rounds>funds?"You need "+gold(stake*rounds)+" for this run.":gold(stake*rounds)+" total \u00b7 Stop any time";
    else if (valid) help="Bet "+gold(stake)+" per draw.";
    else if (stake) help="Enter a smaller amount.";
    el("help").textContent=error||help;
  }
  function edit(){
    if (series) return;
    error="";
    shown=null;
    shownCount=0;
    board(); payTable(); controls();
  }
  function restore(){
    source=last();
    shown=source?Keno.score(source):null;
    picks.clear();
    if (source) {
      source.picks.forEach(n=>picks.add(n));
      risk.value=source.risk;
      amount.value=source.stake;
    }
    shownCount=shown?10:0;
    balls.forEach(b=>b.textContent="");
    board(); payTable(); controls();
  }
  function refresh(){
    if (table.hidden || drawing) return;
    if (source!==last()){
      clearTimeout(timer);
      series=null;
      restore();
    } else controls();
  }
  function finish(){
    drawing=false;
    shownCount=10;
    if (!series?.remaining) series=null;
    board(); payTable(); controls();
    if (shown) cat.play(table.dataset.phase);
    refreshWallet();
    if (series) timer=setTimeout(next,750);
  }
  function interrupt(){
    clearTimeout(timer);
    series=null;
    if (drawing) finish();
    else if(!table.hidden) {board(); controls();}
  }
  function step(){
    if (!drawing) return;
    shownCount=reduced.matches?10:shownCount+1;
    board();
    if (shownCount===10) finish();
    else timer=setTimeout(step,165);
  }
  function next(){
    if (!series || view.hidden || table.hidden || document.hidden || last()!==source) {
      interrupt();
      return;
    }
    drawing=true;
    const r=commit(series.stake,series.risk,series.picks);
    if (!r) {
      drawing=false;
      error="Draw stopped. Check your balance or reload your save.";
      interrupt();
      refreshWallet();
      return;
    }
    source=r.record;
    series.remaining--;
    series.index++;
    shown=r;
    shownCount=0;
    cat.play("cards");
    board(); controls();
    // The transaction is already durable. Reveal the outcome only as the balls land.
    for (const child of el("pays").children) {
      child.classList.remove("kn-paid");
      child.disabled=true;
    }
    el("odds").textContent="10 numbers drawn from 40";
    timer=setTimeout(step,reduced.matches?120:210);
  }
  play.onclick=()=>{
    if (series) {
      if (!series.remaining) return;
      series.remaining=0;
      if (!drawing) interrupt();
      else controls();
      return;
    }
    controls();
    if (play.disabled || source!==last()) return;
    error="";
    const total=auto?Number(count.value):1;
    series={stake:amount.valueAsNumber,risk:risk.value,picks:[...picks],auto,total,remaining:total,index:0};
    next();
  };
  amount.oninput=risk.onchange=edit;
  count.onchange=controls;
  el("manual").onclick=()=>{auto=false; controls();};
  el("auto").onclick=()=>{auto=true; controls();};
  el("half").onclick=()=>{amount.value=Math.floor(amount.valueAsNumber/20)*10;edit();};
  el("double").onclick=()=>{amount.value=amount.valueAsNumber*2;edit();};
  el("clear").onclick=()=>{picks.clear();edit();};
  el("random").onclick=()=>{
    const numbers=Keno.sample(picks.size||10);
    picks.clear();
    numbers.forEach(n=>picks.add(n));
    edit();
  };
  function hide(){
    if (!table.hidden) interrupt();
    table.hidden=true;
    el("heading").hidden=true;
    $("casino-title").hidden=false;
  }
  open.onclick=()=>{
    $("casino-lobby").hidden=$("casino-title").hidden=true;
    el("heading").hidden=table.hidden=false;
    view.scrollTop=0;
    auto=false;
    error="";
    refresh();
    board();payTable();
    cat.play("hello");
    el("back").focus({preventScroll:true});
  };
  el("back").onclick=()=>{
    hide();
    $("casino-lobby").hidden=false;
    view.scrollTop=0;
    open.focus({preventScroll:true});
  };
  document.addEventListener("visibilitychange",()=>{if(document.hidden && series) interrupt();});
  new MutationObserver(()=>{if(view.hidden && series) interrupt();}).observe(view,{attributes:true,attributeFilter:["hidden"]});
  return {hide,refresh,animating:()=>drawing};
}
