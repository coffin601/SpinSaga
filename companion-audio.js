/* Private, local Web Audio instrument. Frequencies in Hz, event offsets in seconds. */
function familiarSound(toggle,level){
  let ctx,master,bus,noise,enabled=true,volume=58,lastPet=0,step=0;
  try{
    enabled=sagaStore.getItem('companion.sound')!=='off'&&
      (sagaStore.getItem('companion.sound')!==null||sagaStore.getItem('purr')!=='no');
    volume=Number(sagaStore.getItem('companion.volume')??58);
    if(!Number.isFinite(volume)||volume<0||volume>100)volume=58;
  }catch{}
  level.value=volume;
  function mix(){
    toggle.textContent=enabled&&volume?'Sound on':'Sound off';
    toggle.setAttribute('aria-pressed',String(!!(enabled&&volume)));
    if(master)master.gain.setTargetAtTime(enabled&&!document.hidden?volume/100:0,ctx.currentTime,.012);
  }
  function ready(){
    if(!enabled||!volume||document.hidden||!window.AudioContext)return false;
    try{
      if(!ctx){
        ctx=new AudioContext({latencyHint:'interactive'});
        master=ctx.createGain();
        master.gain.value=volume/100;
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-10;limiter.ratio.value=6;limiter.attack.value=.002;
        master.connect(limiter).connect(ctx.destination);
        noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      return ctx.state!=='closed';
    }catch{return false}
  }
  function stop(){
    if(!bus)return;
    const old=bus;
    old.gain.setTargetAtTime(0,ctx.currentTime,.012);
    setTimeout(()=>old.disconnect(),110);bus=null;
  }
  function play(kind){
    if(!ready())return;
    const t=ctx.currentTime+.008;
    if(kind==='pet'&&t-lastPet<.26&&lastPet)return;
    if(kind==='pet')lastPet=t;
    stop();
    bus=ctx.createGain();bus.connect(master);
    const echo=ctx.createDelay(),wash=ctx.createGain(),soft=ctx.createBiquadFilter();
    echo.delayTime.value=.125;wash.gain.value=.115;soft.frequency.value=2500;
    echo.connect(soft).connect(wash).connect(bus);
    function voice(node,at,len,gain,attack,pan=0,send=false,sustain=false){
      const a=ctx.createGain(),p=ctx.createStereoPanner(),start=t+at;
      p.pan.value=pan;
      a.gain.setValueAtTime(0,start);
      a.gain.linearRampToValueAtTime(gain,start+attack);
      if(sustain)a.gain.linearRampToValueAtTime(gain*.78,start+len*.64);
      a.gain.exponentialRampToValueAtTime(.00001,start+len);
      node.connect(a).connect(p).connect(bus);if(send)p.connect(echo);
    }
    function tone(at,f,end,gain,len,attack=.005,pan=0,send=false){
      const o=ctx.createOscillator();o.frequency.setValueAtTime(f,t+at);
      o.frequency.exponentialRampToValueAtTime(end,t+at+Math.min(.088,len*.7));
      voice(o,at,len,gain,attack,pan,send);
      o.start(t+at);o.stop(t+at+len+.01);
    }
    function bell(at,f,g=.13,pan=0){
      tone(at,f*1.005,f,g,1.32,.006,pan,true);
      tone(at,f*2.01,f*2.01,g*.32,.56,.004,pan,true);
      tone(at,f*3.99,f*3.99,g*.08,.21,.002,pan);
      tone(at,f/2,f/2,g*.44,.65,.012,pan);
    }
    function brush(at,f,len,g,pan=0){
      const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      s.buffer=noise;filter.type='bandpass';filter.frequency.value=f;filter.Q.value=1.2;
      s.connect(filter);voice(filter,at,len,g,len*.21,pan);
      s.start(t+at,Math.random()*.65,len);
    }
    function pop(at,pitch,pan=0){
      tone(at,pitch*2.35,pitch,.24,.28,.003,pan);
      tone(at+.009,pitch*.97,pitch*.68,.11,.19,.004,pan);
      brush(at,1250,.09,.1,pan);
    }
    // Two resonances and filtered air, pulsed by a drifting laryngeal rhythm.
    function purr(at){
      const rumble=ctx.createBufferSource(),b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.1),ctx.sampleRate);
      const samples=b.getChannelData(0),tau=Math.PI*2;
      let cycle=0,air=0;
      for(let i=0;i<samples.length;i++){
        const x=i/ctx.sampleRate;
        cycle+=(25.5+1.3*Math.sin(5*x)+.52*Math.sin(13*x))/ctx.sampleRate;
        air+=.075*(Math.random()*2-1-air);
        const pulse=.22+.78*Math.pow(1-(cycle%1),2);
        const breath=.58+.42*Math.abs(Math.sin(x*3.7+.4));
        samples[i]=breath*pulse*(air*1.35+.32*Math.sin(tau*cycle*3)+.21*Math.sin(tau*cycle*5));
      }
      rumble.buffer=b;voice(rumble,at,2.09,.82,.115,0,false,true);rumble.start(t+at);
    }
    function trill(at,f){
      for(let h=1;h<=6;h++){
        const o=ctx.createOscillator(),start=t+at;
        o.frequency.setValueCurveAtTime(Float32Array.from([.68,.82,.96,1,1.035,1.02,1.06,1.03,1.13,1.23],v=>v*f*h),start,.29);
        voice(o,at,.36,[0,.093,.065,.048,.018,.011,.005][h],.049,.08,false,true);
        o.start(start);o.stop(start+.37);
      }
    }
    const note=[659.25,783.99,987.77,880][step++%4];
    if(kind==='pet'){
      pop(0,280);brush(.02,800,.46,.085);purr(.04);
      bell(.08,note,.095,-.17);bell(.207,note*1.5,.054,.17);
    }else if(kind==='catch'){
      pop(.01,210);bell(.04,note,.12);bell(.12,note*1.5,.085);
    }else if(kind==='miss'){
      brush(.01,560,.24,.08);
    }else if(kind==='play'){
      brush(.04,2200,.55,.115);trill(.03,465);
      pop(.69,194,-.32);bell(.715,783.99,.098,-.28);
      pop(.94,137,-.4);pop(1.27,257,.12);bell(1.29,1174.66,.09,.25);
      pop(1.57,160,.45);pop(1.77,135,.58);brush(1.41,1120,.59,.09,.32);
    }else if(kind==='sleep'){
      brush(0,620,1.3,.21);[783.99,659.25,493.88,329.63].forEach((f,i)=>bell(.06+i*.28,f,.092-i*.009,.21-i*.14));
      brush(1.41,410,.7,.2);purr(1.63);
    }else if(kind==='wake'||kind==='surprise'){
      trill(.02,kind==='wake'?389:533);bell(.23,659.25,.08);bell(.36,987.77,.07,.22);
    }else if(kind==='win'){
      [329.63,493.88,659.25,783.99,987.77,1318.51].forEach((f,i)=>bell(i*.094,f,.14-i*.01,(i-2)*.12));
      pop(.01,132);brush(.28,3600,1,.07);
    }else{
      bell(.005,587.33,.12,-.16);bell(.106,880,.09,.16);
    }
  }
  function save(){
    try{sagaStore.setItem('companion.sound',enabled?'on':'off');sagaStore.setItem('companion.volume',String(volume))}catch{}
    mix();
  }
  toggle.onclick=()=>{enabled=!enabled||!volume;if(!volume)level.value=volume=58;save();if(enabled)play('equip');else stop()};
  level.oninput=()=>{volume=Number(level.value);enabled=volume>0;save()};
  level.onchange=()=>play('equip');
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();mix()});
  mix();return {play,stop};
}
