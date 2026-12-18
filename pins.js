/* Original miniature enamel designs. Each path is drawn in a 20-unit grid. */
const pinStudio = (() => {
  const patterns = {
    bloom: ["M7 1h6v2h3v3h2v4h-2v2h-5v4h2v-2h5v3h-2v2H4v-2H2v-4h5v2h2v-3H4v-2H2V6h2V3h3Z",
      "M7 4h6v2h2v3h-2v1H7V9H5V6h2Z","M8 6h1v2H8Zm3 0h1v2h-1Z","M3 14h3v2h2v2H5v-1H3Zm11 1h3v1h-2v2h-3v-1h2Z"],
    wing: ["M1 2h3v2h3v2h5v4h3v2h3v2h1v4H3v-5h2v-2H3V9H2V6H1Z",
      "M2 4h1v1h3v2h5v1H5v1h4v1H5V8H3V6H2ZM4 15h14v2H4Zm7-5h2v2h-2v2H9v-2h2Z","M4 13h4v1H4Zm9 0h3v1h-3Z","M6 11h2v2H6Z"],
    star: ["M9 1h2v2h1v2h1v2h6v3h-2v2h-2v3h1v4h-3v-1h-2v-1H9v1H7v1H4v-4h1v-3H3v-2H1V7h6V5h1V3h1Z",
      "M9 4h2v2H9v3H4V8h4V6h1Z","M7 10h2v3H7Zm4 0h2v3h-2Z","M5 13h2v1H5Zm8 0h2v1h-2Z"],
    helm: ["M7 1h6v2h3v3h2v5h1v5h-4v2h-3v1H8v-1H5v-2H1v-5h1V6h2V3h3Z",
      "M5 5h2V3h4v1H8v2H5ZM3 12h1v3H3Z","M4 7h12v4h-3v2h-2v3H9v-3H7v-2H4Z","M5 8h10v1h-3v1h-1v3H9v-3H8V9H5Z"],
    blade: ["M14 2h5v5h-2v2h-2v2h-2v2h2v3h-3v-1h-2v-1H8v2H6v3H1v-5h3v-2h2v-2H5V8H4V5h3v2h2V6h2V4h3Z",
      "M10 8h2V6h3V4h2v1h-1v2h-2v2h-2v2h-2Z","M4 14h2v-2h2v2H6v2H4Z","M7 9h2v2h2v2H9v-2H7ZM2 15h2v2H2Z"],
    gem: ["M5 2h10v2h2v2h2v5h-2v2h-2v2h-2v2h-2v2H9v-2H7v-2H5v-2H3v-2H1V6h2V4h2Z",
      "M6 4h3v1H7v2H5v1H3V7h1V6h2Zm4 0h2v2h1v2h-2V6h-1Z","M3 9h14v1H3Zm10 1h3v2h-2v2h-2v1h-1v-2h2Z","M5 10h3v3h1v2H8v-1H7v-2H5Z"],
    heart: ["M3 3h5v2h4V3h5v2h2v6h-2v2h-2v2h-2v2h-2v2H9v-2H7v-2H5v-2H3v-2H1V5h2Z",
      "M4 5h3v1H5v2H3V6h1Z","M15 9h2v2h-2v2h-2v2h-2v2H9v-2h2v-2h2v-2h2Z","M4 10h2v2H4Z"],
    ghost: ["M7 1h6v2h3v2h2v5h1v8h-4v-2h-2v2H7v-2H5v2H1v-8h1V5h2V3h3Z",
      "M5 6h4v5H5Zm6 0h4v5h-4ZM7 3h4v1H7Z","M7 8h2v3H7Zm6 0h2v3h-2Z","M4 12h3v1H4Zm9 0h3v1h-3Z"]
  };
  let uid=0;
  function art(game,rank) {
    const title=game.title.toLowerCase();
    let hash=0;
    for(const c of title) hash=(hash*31+c.charCodeAt(0))>>>0;
    const shape=[[/mario|garden|flower/,"bloom"],[/sonic|speed|racing|kart/,"wing"],[/kirby|star|galaxy/,"star"],[/metroid|robot|mega man/,"helm"],[/sword|zelda|knight|warrior/,"blade"],[/ghost|castle|horror/,"ghost"],[/puzzle|tetris|rope/,"gem"]].find(([re])=>re.test(title))?.[1] || Object.keys(patterns)[hash%8];
    const [outline,light,dark,accent]=patterns[shape], key="pin"+(++uid);
    const colors={bloom:356,wing:213,star:43,helm:15,heart:345};
    const h=colors[shape]??(hash%360);
    const metal=({legendary:"#ffc04c",epic:"#c68aff",rare:"#73cdff",uncommon:"#79edbd"})[rank]||"#bcc3da";
    return `<svg viewBox="-1 -1 22 23" aria-hidden="true"><defs>
      <linearGradient id="${key}m" x2="38%" y2="100%"><stop stop-color="white"/><stop offset=".23" stop-color="${metal}"/><stop offset=".42" stop-color="#574454"/><stop offset=".48" stop-color="white"/><stop offset=".76" stop-color="${metal}"/><stop offset="1" stop-color="#675051"/></linearGradient>
      <linearGradient id="${key}e" x2="30%" y2="100%"><stop stop-color="hsl(${h} 98% 78%)"/><stop offset=".46" stop-color="hsl(${h} 96% 55%)"/><stop offset="1" stop-color="hsl(${h-23} 89% 32%)"/></linearGradient>
      <clipPath id="${key}c"><path d="${outline}"/></clipPath></defs>
      <g stroke-linejoin="round"><path d="${outline}" transform="translate(0 .64)" stroke="#372939" stroke-width="2"/>
      <path d="${outline}" stroke="url(#${key}m)" stroke-width="1.84"/>
      <path d="${outline}" fill="url(#${key}e)" stroke="#311e36" stroke-width=".38"/>
      <path d="${light}" fill="ivory"/><path d="${dark}" fill="#201730"/>
      <path d="${accent}" fill="${shape==="star"?"#ff7082":"#78ffcf"}" stroke="#382139" stroke-width=".18"/></g>
      <g clip-path="url(#${key}c)"><path d="M0 0H20L0 12Z" fill="#fff" opacity=".13"/><path class="pin-glint" d="M-9 0h5l-8 21h-5Z" fill="white" opacity=".48"/></g></svg>`;
  }
  let ctx,master;
  let muted=false;
  try{ muted=sagaStore.getItem("pack-muted")==="1"; }catch{}
  function play(rank,short) {
    if(muted || !window.AudioContext) return;
    try {
      ctx ||= new AudioContext();
      ctx.resume().catch(()=>{});
      if(!master){master=ctx.createGain();master.connect(ctx.destination);}
      master.gain.value=.54;
      const start=ctx.currentTime+.025;
      function hit(source,delay,len,volume){
        const t=start+delay,g=ctx.createGain();
        g.gain.setValueAtTime(0,t);
        g.gain.linearRampToValueAtTime(volume,t+.008);
        g.gain.exponentialRampToValueAtTime(.0001,t+len);
        source.connect(g);g.connect(master);source.start(t);source.stop(t+len);
      }
      const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.4),ctx.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)*(1+Math.sin(i*.016));
      for(let i=0;i<9;i++){
        const src=ctx.createBufferSource();src.buffer=noise;src.playbackRate.value=.6+Math.random();
        hit(src,.026*i+(short?0:.21),.09+i*.013,.19);
      }
      const t=short?.24:.91;
      const bass=ctx.createOscillator();bass.frequency.setValueAtTime(170,start+t);bass.frequency.exponentialRampToValueAtTime(43,start+t+.29);
      hit(bass,t,.46,.45);
      const notes=[523.25,659.25,784,1046.5,1318.51,1568,2093];
      notes.slice(0,({legendary:7,epic:6,rare:5})[rank]||4).forEach((hz,i)=>{
        [1,2.01,3.98].forEach((ratio,j)=>{
          const bell=ctx.createOscillator();bell.frequency.value=hz*ratio;
          hit(bell,t+i*.086,1.38/(j+1),.155/(j+1)**2);
        });
      });
    }catch{/* Silent playback still awards the pin. */}
  }
  function prepare(modal,rank){
    const stage=modal.querySelector(".pack-stage");
    stage.style.setProperty("--spark",({legendary:"#ffce69",epic:"#c88aff",rare:"#72cbff",uncommon:"#74ffca"})[rank]||"#dee4ff");
    const button=document.createElement("button");
    button.className="pack-audio";button.type="button";
    function label(){button.textContent=muted?"Sound off":"Sound on";button.setAttribute("aria-pressed",String(!muted));}
    label();
    button.onclick=()=>{
      muted=!muted;label();
      if(master)master.gain.value=muted?0:.54;
      try{sagaStore.setItem("pack-muted",muted?"1":"0");}catch{}
    };
    modal.querySelector("section").prepend(button);
    const foil=stage.querySelector(".foil-pack");
    foil.insertAdjacentHTML("afterend",'<div class="foil-lid" aria-hidden="true"></div>');
    for(let i=0;i<30;i++){
      const p=document.createElement("i"),a=i*2.4,r=83+Math.random()*101;
      p.className="pin-spark";
      p.style.cssText=`--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px;--lag:${Math.random()*.19}s`;
      stage.append(p);
    }
  }
  function open(foil,rank){
    const short=matchMedia("(prefers-reduced-motion: reduce)").matches;
    foil.parentElement.classList.add("breaking");
    play(rank,short);
    return short?220:880;
  }
  return {art,prepare,open};
})();
