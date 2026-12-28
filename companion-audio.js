/* Original wheel and reveal cues plus edited ElevenLabs companion clips. */
function familiarSound(toggle,level){
  let ctx,master,enabled=true,volume=58,generation=0;
  const buffers=new Map(),active=new Set();
  const mix={purr:.92,portal:.48,star:.36,quest:.68,victory:.54};
  try{
    const choice=sagaStore.getItem('companion.sound');
    enabled=choice!=='off'&&(choice!==null||sagaStore.getItem('purr')!=='no');
    volume=Number(sagaStore.getItem('companion.volume')??58);
    if(!Number.isFinite(volume)||volume<0||volume>100)volume=58;
  }catch{}
  level.value=volume;
  function update(){
    toggle.textContent=enabled&&volume?'Sound on':'Sound off';
    toggle.setAttribute('aria-pressed',String(!!(enabled&&volume)));
    if(master)master.gain.setTargetAtTime(enabled?volume/100:0,ctx.currentTime,.012);
  }
  function stop(){
    generation++;
    for(const source of active)source.stop();
    active.clear();
  }
  function load(id){
    if(!buffers.has(id)){
      const version=id==='portal'||id==='quest'?'?v=2':'';
      buffers.set(id,fetch('sounds/'+id+'.mp3'+version).then(r=>{
        if(!r.ok)throw Error('Audio unavailable');
        return r.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>{buffers.delete(id);return null}));
    }
    return buffers.get(id);
  }
  async function play(id){
    if(!enabled||!volume||document.hidden||!window.AudioContext||!Object.hasOwn(mix,id))return;
    try{
      if(!ctx){
        ctx=new AudioContext({latencyHint:'interactive'});
        master=ctx.createGain();master.gain.value=volume/100;master.connect(ctx.destination);
      }
      const ticket=++generation;
      const resume=ctx.state==='running'?Promise.resolve():ctx.resume();
      const buffer=await load(id);
      await resume;
      if(!buffer||generation!==ticket||document.hidden)return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=buffer;gain.gain.value=mix[id];
      source.connect(gain);gain.connect(master);
      source.onended=()=>{active.delete(source);gain.disconnect()};
      active.add(source);source.start();
      if(id==='portal')load('quest');
    }catch{ /* A muted or unavailable audio device must never block a spin. */ }
  }
  function save(){
    try{sagaStore.setItem('companion.sound',enabled?'on':'off');sagaStore.setItem('companion.volume',String(volume))}catch{}
    update();
  }
  toggle.onclick=()=>{enabled=!enabled||!volume;if(!volume)level.value=volume=58;save();if(enabled)play('star');else stop()};
  level.oninput=()=>{volume=Number(level.value);enabled=volume>0;save()};
  level.onchange=()=>play('star');
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  update();return {play,stop};
}
