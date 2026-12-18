(() => {
  const root = document.documentElement;
  const panel = document.getElementById('designer');
  const opener = document.getElementById('appearance');
  const key = 'spinSaga.appearance.v1';
  const fields = [
    ['Layout'],
    ['layout','Wheel position',{left:'Left',right:'Right',stack:'Above consoles'}],
    ['page','Page width',960,1600,20],
    ['diameter','Wheel size',200,540,5],
    ['logo','Sword logo',100,185,1],
    ['pointer','Coffin height',42,80,2],
    ['marks','Console logos',{silver:'Silver',original:'Original colors'}],
    ['tile','Console height',60,114,2],
    ['space','Tile gap',4,18,1],
    ['curve','Rounded corners',0,26,1],
    ['Type and details'],
    ['display','Headings',{Cinzel:'Cinzel',Georgia:'Georgia','"Segoe UI"':'Segoe UI',Garamond:'Garamond'}],
    ['headline','Title size',24,58,1],
    ['ornament','Silver detailing',0,100,5],
    ['stars','Starlight',0,100,5],
    ['scenery','Castle backdrop',0,100,5],
    ['Colors'],
    ['ground','Background'],['surface','Panels'],['ink','Text'],['accent','Accent'],['silver','Metal trim'],
    ['Wheel colors'],['slice-a','First segment'],['slice-b','Second segment'],['slice-c','Third segment']
  ];
  const defaults = {}, controls = {};
  const style = getComputedStyle(root);
  panel.innerHTML = '<header><h2>Appearance</h2><button id="dock-editor" aria-label="Move editor to the opposite side" title="Move editor">⇄</button><button type="button" aria-label="Close without saving" id="leave-design">×</button></header><div class="settings"></div><footer><div role="status">Changes save in this browser.</div><button id="reset-theme">Reset</button><button id="save-theme">Save design</button></footer>';
  const settings = panel.querySelector('.settings');
  for (const [name,label,kind,max,step] of fields) {
    if (!label) {
      const heading = document.createElement('h3');
      heading.textContent = name;
      settings.append(heading);
      continue;
    }
    const row = document.createElement('label');
    row.textContent = label;
    const select = typeof kind === 'object';
    const input = document.createElement(select ? 'select' : 'input');
    if (select) {
      for (const [value,text] of Object.entries(kind)) input.add(new Option(text,value));
    } else if (max) {
      Object.assign(input,{type:'range',min:kind,max,step});
      row.append(document.createElement('output'));
    } else input.type = 'color';
    input.setAttribute('aria-label',label);
    const initial = style.getPropertyValue('--'+name).trim();
    defaults[name] = name==='layout' ? 'left' : name==='marks'?'silver': select ? initial.split(',')[0] : max ? parseFloat(initial)*(['ornament','stars','scenery'].includes(name)?100:1) : initial;
    controls[name] = input;
    row.append(input);
    settings.append(row);
    input.oninput = () => {
      apply(name,input.value);
      panel.querySelector('[role=status]').textContent='Previewing changes. Close to cancel.';
    };
  }
  function apply(name,value) {
    const input = controls[name];
    input.value = value;
    if (!input.value) input.value=defaults[name];
    const unit = ['ornament','stars','scenery'].includes(name)?'%':'px';
    if (input.type==='range') input.previousElementSibling.textContent=input.value+unit;
    if (name==='layout') root.dataset.layout=input.value;
    else if (name==='marks') root.dataset.marks=input.value;
    else root.style.setProperty('--'+name,['ornament','stars','scenery'].includes(name)?input.value/100:input.value+(input.type==='range'?'px':''));
  }
  function render(data) {
    for (const name of Object.keys(controls)) apply(name,data?.[name]??defaults[name]);
  }
  const readControls = () => Object.fromEntries(Object.entries(controls).map(([k,input])=>[k,input.value]));
  panel.querySelector('#dock-editor').onclick=()=>panel.classList.toggle('opposite');
  // Palette previews leave personal sizing, spacing, and layout choices alone.
  const colors = ['ground','surface','ink','accent','silver','slice-a','slice-b','slice-c'];
  const palettes = {
    Amethyst:colors.map(k=>defaults[k]),
    Garnet:['#10090f','#21151d','#fff2eb','#f49aae','#edd3c0','#79334b','#311924','#50233a'],
    Moonstone:['#070d15','#111e2a','#eff9ff','#92dafa','#d4e9ed','#225672','#152a40','#243d58']
  };
  const swatches = document.createElement('div');
  swatches.className='swatches';
  for (const [name,values] of Object.entries(palettes)) {
    const button = document.createElement('button');
    button.type='button';
    const sample=document.createElement('i');
    sample.style.background='linear-gradient(105deg,'+values[5]+' 33%,'+values[3]+' 34% 66%,'+values[4]+' 67%)';
    button.append(sample,name);
    button.onclick=()=>{
      colors.forEach((key,i)=>apply(key,values[i]));
      panel.querySelector('[role=status]').textContent='Previewing '+name+'. Save to keep it.';
    };
    swatches.append(button);
  }
  controls.ground.parentElement.before(swatches);
  const files = document.createElement('div');
  files.className = 'theme-files';
  files.innerHTML = '<button>Export design</button><button>Import design</button><input type="file" accept=".json" hidden>';
  settings.append(files);
  const [download,load,picker] = files.children;
  download.onclick=()=>{
    const a=document.createElement('a');
    const snapshot=JSON.stringify({spinSagaDesign:1,settings:readControls()},null,2);
    a.href=URL.createObjectURL(new Blob([snapshot],{type:'application/json'}));
    a.download='Spin-Saga-Design.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };
  load.onclick=()=>picker.click();
  picker.onchange=async()=>{
    const file=picker.files[0];
    if(!file)return;
    const status=panel.querySelector('[role=status]');
    try {
      if(file.size>32768)throw Error();
      const data=JSON.parse(await file.text());
      if(data.spinSagaDesign!==1 || !data.settings || typeof data.settings!=='object')throw Error();
      render(data.settings);
      status.textContent='Previewing imported design. Save to keep it.';
    } catch {status.textContent='Select a Spin Saga design JSON file.';}
    picker.value='';
  };
  let saved = {};
  try {saved = JSON.parse(sagaStore.getItem(key)||'{}');} catch {}
  render(saved);
  function close() {
    render(saved);
    panel.hidden=true;
    opener.setAttribute('aria-expanded','false');
    opener.focus();
  }
  opener.onclick=()=>{
    if (!panel.hidden) return close();
    panel.hidden=false;
    opener.setAttribute('aria-expanded','true');
    panel.querySelector('[role=status]').textContent='Changes save in this browser.';
    panel.querySelector('button').focus();
  };
  document.querySelector('.edit-design').onclick=()=>{
    if (panel.hidden) opener.click();
    panel.querySelector('button').focus();
  };
  panel.querySelector('#leave-design').onclick=close;
  panel.querySelector('#reset-theme').onclick=()=>{
    render(defaults);
    panel.querySelector('[role=status]').textContent='Previewing defaults. Save to keep them.';
  };
  panel.querySelector('#save-theme').onclick=()=>{
    const next = readControls();
    try {sagaStore.setItem(key,JSON.stringify(next));}
    catch {panel.querySelector('[role=status]').textContent='Storage unavailable. Changes are temporary.';return;}
    saved=next;
    close();
  };
  panel.addEventListener('keydown',e=>{
    e.stopPropagation();
    if (e.key==='Escape') close();
  });
})();
