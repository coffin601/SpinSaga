// Home upgrades use the same purse and quest record as the rest of the shop.
function installHousing(room,F,onBuy){
  const tabs=room.querySelector('.fam-categories');
  const tab=document.createElement('button');
  tab.type='button';
  tab.dataset.shelf='fam-housing';
  tab.textContent='Home';
  tab.setAttribute('aria-pressed','false');
  tabs.append(tab);
  const panel=document.createElement('div');
  panel.id='fam-housing';
  panel.hidden=true;
  room.querySelector('#fam-provisions').after(panel);
  panel.innerHTML=`
    <div class="house-current"><span>Living in <b></b></span><span></span></div>
    <div class="house-art">
      <button type="button" aria-label="Previous home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5L8 12l7 7"/></svg></button>
      <button type="button" aria-label="Next home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      <div aria-live="polite"><small></small><h3></h3></div>
    </div>
    <div class="house-chapters" aria-hidden="true"></div>
    <p class="house-benefit"></p>
    <div class="house-goals"></div>
    <div class="house-actions">
      <button type="button" class="house-cancel" hidden>Cancel</button>
      <button type="button" class="house-move"></button>
    </div>
    <p class="house-note" role="status"></p>`;
  const find=selector=>panel.querySelector(selector);
  const art=find('.house-art'),move=find('.house-move'),cancel=find('.house-cancel');
  const markers=F.homes.map(()=>find('.house-chapters').appendChild(document.createElement('i')));
  const arrows=art.querySelectorAll('button');
  const format=n=>n.toLocaleString();
  let current=-1,selected=0,stats,confirming=false;
  function paint(){
    const home=F.homes[selected],here=F.homes[current];
    const next=selected===current+1,owned=selected<=current;
    const canMove=next&&stats.dust>=home.cost&&stats.clears>=home.clears&&!stats.debt;
    if(!canMove)confirming=false;
    find('.house-current b').textContent=here.name;
    find('.house-current span:last-child').textContent=here.discount?here.discount+'% off food':'Full price food';
    art.dataset.home=selected;
    find('small').textContent=selected===current?'Current home':owned?'Previous home':next?'Next home':'Future home';
    find('h3').textContent=home.name;
    markers.forEach((marker,i)=>marker.className=i===selected?'active':i<=current?'owned':'');
    find('.house-benefit').textContent=[
      'A borrowed attic and a stray kitten. Your first quest could pay for tomorrow’s dinner.',
      'A warm hearth and a garden of your own.',
      'A home above the market, close to the best stalls.',
      'A quiet estate with a pantry stocked from your land.',
      'A castle among the clouds, all from that first quest.'
    ][selected];
    const goals=find('.house-goals');
    goals.replaceChildren();
    function row(label,value,met){
      const line=document.createElement('div'),number=document.createElement('b');
      number.textContent=value;
      if(met)number.className='met';
      line.append(label,number);goals.append(line);
    }
    if(home.discount)row('Food discount',home.discount+'%',true);
    if(!owned){
      row('Quests mastered',format(stats.clears)+' / '+format(home.clears),stats.clears>=home.clears);
      row('Gold',format(stats.dust)+' / '+format(home.cost),stats.dust>=home.cost);
    }
    move.hidden=owned;move.disabled=!canMove;
    cancel.hidden=!confirming;
    move.textContent=(confirming?'Confirm':'Move in')+' · '+format(home.cost)+' gold';
    find('.house-note').textContent=confirming?'This move is permanent. You’ll have '+format(stats.dust-home.cost)+' gold left.':
      owned?'':!next?'Move into the '+F.homes[current+1].name+' first.':
      stats.debt?'Repay your tab before moving.':
      canMove?'Your cat and belongings move with you.':'';
  }
  function preview(index){
    selected=(index+F.homes.length)%F.homes.length;confirming=false;paint();
  }
  arrows[0].onclick=()=>preview(selected-1);
  arrows[1].onclick=()=>preview(selected+1);
  cancel.onclick=()=>{preview(selected);move.focus()};
  move.onclick=()=>{
    if(move.disabled||move.hidden)return;
    if(!confirming){confirming=true;paint();return}
    confirming=false;
    onBuy();
    tab.focus({preventScroll:true});
  };
  tab.addEventListener('click',()=>preview(Math.min(current+1,F.homes.length-1)));
  return function update(p,s){
    const index=p.life?.home??0;
    room.dataset.home=index;
    stats=s;
    if(current!==index){
      selected=current<0?Math.min(index+1,F.homes.length-1):index;
      current=index;confirming=false;
    }
    if(!room.open||panel.hidden)confirming=false;
    paint();
  };
}
