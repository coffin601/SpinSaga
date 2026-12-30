// Development has a local copy of Core. A hosted or offline session may not
// have Core at all, so don't make smooth animation depend on the network.
async function familiarModel(root) {
  if(!window.Live2DCubismCore){
    const script=document.createElement('script');
    script.crossOrigin='anonymous';
    script.integrity='sha384-KshektsgDLeJaInLQF891mST1tYYMpWEuzK4rQ6eYpwBwPohR3CjQEO855CYGgh6';
    script.src=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
      ?root+'live2dcubismcore.min.js'
      :'https://cubism.live2d.com/sdk-web/core/06/live2dcubismcore.min.js';
    await new Promise(resolve=>{
      const timeout=setTimeout(resolve,1200);
      script.onload=script.onerror=()=>{clearTimeout(timeout);resolve()};
      document.head.append(script);
    });
  }
  const core=window.Live2DCubismCore;
  if(!core)return null;
  const res=await fetch(root+'Familiar.moc3');
  if(!res.ok)return null;
  const model=core.Model.fromMoc(core.Moc.fromArrayBuffer(await res.arrayBuffer()));
  model.update();
  return model;
}

// Each painted layer has its own origin in the 2048px atlas. When Core is
// missing use these bounds for the same skin, lids, paw and tail animations.
function familiarLayers(){
  const bounds=[
    [11,11], [435,11], [11,543], [435,547,233,33,136,138],
    [579,547,90,-15,141,184], [859,11], [11,1075]
  ];
  const indices=new Uint16Array([0,1,2,2,1,3]);
  const layers=bounds.map(([u,v,x=-1,y=-1,w=418,h=526])=>{
    const uv=[],points=[];
    for(const [i,j] of [[w,0],[0,0],[w,h],[0,h]]){
      uv.push((u+i)/2048,1-(v+j)/2048);
      points.push((x+i-208)/416,(262-y-j)/416);
    }
    return {uv:new Float32Array(uv),points:new Float32Array(points)};
  });
  return {
    ids:layers.map((_,i)=>i),vertexUvs:layers.map(l=>l.uv),
    vertexPositions:layers.map(l=>l.points),indices:layers.map(()=>indices),
    opacities:layers.map(()=>1)
  };
}

/* This renderer targets Familiar's seven normal-blended meshes and single atlas. */
async function familiarRig(cat, fallback, {manual=false,useCore=true}={}) {
  const root='familiar-live/', canvas=document.createElement('canvas');
  const load=async(name)=>{
    const res=await fetch(root+name);
    if(!res.ok)throw Error(name);
    return res.json();
  };
  const img=new Image();img.src=root+'texture_00.png?v=stella1';
  const sleepArt=new Image();sleepArt.src="kitten-motion.webp?v=stella1";
  const [model,motion,limbs]=await Promise.all([
    useCore?familiarModel(root).catch(()=>null):null,load('Curious.motion3.json'),
    companionLimbs(root),img.decode(),sleepArt.decode()
  ]);
  const d=model?model.drawables:familiarLayers();
  const order=model?d.ids.map((_,i)=>i).sort((a,b)=>model.renderOrders[a]-model.renderOrders[b]):[6,5,4,3,2,1,0];
  canvas.width=416;canvas.height=524;
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false});
  if(!gl)throw Error('WebGL unavailable');
  function program(vertex){
    const p=gl.createProgram();
    function compile(type,src){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);
    }
    compile(gl.VERTEX_SHADER,'attribute vec2 pos,uv;varying vec2 tex;void main(){tex=uv;'+vertex+'}');
    compile(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec2 tex;
      uniform sampler2D atlas;
      uniform float alpha,part,lid,fold,doze;
      uniform vec4 box;
      void main(){
        vec4 ink=texture2D(atlas,tex);
        vec2 local=(tex-box.xy)/box.zw;
        float opacity=alpha;
        if(part==0.){
          // Sweep the lids over each eye instead of dissolving one face into another.
          float x=local.x-(local.x<.535?.435:.626);
          float edge=.24+.14*lid+.115*(local.x-.53)+4.*x*x;
          opacity=(1.-smoothstep(edge-.008,edge+.008,local.y))*smoothstep(.01,.25,lid);
        }
        if(part==2.){
          opacity*=1.-smoothstep(.467,.482,local.y);
          // Tuck away the tongue as the muzzle relaxes.
          vec2 pt=local*vec2(418.,526.)-vec2(218.,201.);
          float seam=.32*abs(pt.x)+.109*pt.x;
          float lip=(1.-smoothstep(10.,14.,abs(pt.x)))*smoothstep(-.6,.8,pt.y-seam);
          float jaw=max(0.,19.-.67*pt.y);
          vec4 muzzle=texture2D(atlas,tex-vec2(0.,jaw/2048.));
          ink=mix(ink,muzzle,doze*lip);
        }
        if(part==5.){
          // Soften the hairline where the gold piping meets the tail root.
          opacity*=smoothstep(398.,404.,local.y*526.);
        }
        if(part==6.){
          opacity*=smoothstep(.417,.428,local.y);
          // Reveal shaded belly fur behind the independently lifted foreleg.
          float height=smoothstep(.65,.86,local.y);
          float center=mix(.417,.462,height);
          float width=mix(.088,.057,height);
          float r=abs(local.x-center)/width;
          float mask=fold*smoothstep(.604,.712,local.y)*(1.-smoothstep(.83,1.13,r));
          vec2 under=vec2(.316+.52*(local.x-center),.701+.44*(local.y-.63));
          vec4 fur=texture2D(atlas,box.xy+under*box.zw);
          float shade=.67-.32*smoothstep(.74,.89,local.y);
          ink=mix(ink,vec4(fur.rgb*shade,fur.a)*ink.a,mask);
          opacity*=1.-mask*smoothstep(.885,.898,local.y-.02*r*r);
        }
        gl_FragColor=ink*opacity;
      }`);
    gl.bindAttribLocation(p,0,'pos');gl.bindAttribLocation(p,1,'uv');
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    return {p,alpha:gl.getUniformLocation(p,'alpha')};
  }
  const mesh=program('gl_Position=vec4(pos*vec2(2.,1.58778626),0.,1.);');
  const loc=name=>gl.getUniformLocation(mesh.p,name);
  const part=loc('part'),box=loc('box'),lid=loc('lid'),fold=loc('fold'),doze=loc('doze');
  const body=program('gl_Position=vec4(pos,0.,1.);');
  gl.useProgram(body.p);gl.uniform1f(gl.getUniformLocation(body.p,'part'),-1);gl.uniform4f(gl.getUniformLocation(body.p,'box'),0,0,1,1);
  function texture(source){
    const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    if(source){
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    }else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,416,524,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    return tx;
  }
  const atlas=texture(img),surface=texture(null),fb=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,surface,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete surface');
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  function buffer(data,type=gl.ARRAY_BUFFER){
    const b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,data,gl.STATIC_DRAW);return b;
  }
  const make=(uv,idx)=>({uv:buffer(uv),idx:buffer(idx,gl.ELEMENT_ARRAY_BUFFER),n:idx.length,xy:gl.createBuffer()});
  const layers=d.ids.map((_,i)=>make(d.vertexUvs[i],d.indices[i]));
  function draw(pr,b,xy,alpha){
    if(!alpha)return;
    gl.uniform1f(pr.alpha,alpha);
    gl.bindBuffer(gl.ARRAY_BUFFER,b.xy);gl.bufferData(gl.ARRAY_BUFFER,xy,gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,b.uv);gl.vertexAttribPointer(1,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.idx);gl.drawElements(gl.TRIANGLES,b.n,gl.UNSIGNED_SHORT,0);
  }
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  // Continuous skin across the clasp and hood. Weights taper to zero at planted paws.
  const uv=[],idx=[],bones=[],cols=44,rows=56;
  const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const x=i/cols,y=j/rows,k=j*(cols+1)+i;
    uv.push(x,1-y);
    if(i<cols&&j<rows)idx.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    const weight=(a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
    bones.push([x,y,weight(.68,.88,.15,.086),weight(.5,.6,.24,.22)]);
  }
  const skin=make(new Float32Array(uv),new Uint16Array(idx)),xy=new Float32Array(uv.length);
  // Curious uses cubic segments with equally spaced time handles.
  const curves=motion.Curves.map(c=>c.Segments);
  function sample(a,t){
    for(let i=2;i<a.length;i+=7)if(t<=a[i+5]){
      const u=(t-a[i-2])/(a[i+5]-a[i-2]),v=1-u;
      return v*v*v*a[i-1]+3*u*v*v*a[i+2]+3*u*u*v*a[i+4]+u*u*u*a[i+6];
    }
    return a.at(-1);
  }
  let pose='idle',age=0,time=0,paused=true,raf=0,last=0,aim=0,focus=0,closed=0,nap=0,lean=0,failed=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const slots=model?.parameters.ids;
  const set=(id,v)=>model.parameters.values[slots.indexOf(id)]=v;
  const parts=order.map(i=>({i,points:new Float32Array(d.vertexPositions[i].length),head:[0,2,3,4].includes(i)}));
  // The clasp belongs behind the hood as the kitten curls up.
  parts.splice(2,0,parts.splice(parts.findIndex(q=>q.i===1),1)[0]);
  const overlay=texture(null);
  const quad=make(new Float32Array([0,1,1,1,0,0,1,0]),new Uint16Array([0,1,2,2,1,3]));
  const clipSpace=new Float32Array([-1,1,1,1,-1,-1,1,-1]);
  function display(layer){
    gl.useProgram(body.p);gl.bindTexture(gl.TEXTURE_2D,overlay);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,layer);
    draw(body,quad,clipSpace,1);
  }
  function region(i){
    gl.uniform1f(part,i);
    const uv=d.vertexUvs[i];
    gl.uniform4f(box,uv[2],uv[1],uv[0]-uv[2],uv[5]-uv[1]);
  }
  let settle=0;
  // Use the painted sleeping pose intact. Movement stays local to the ribs,
  // tail tip and ear. The cheek and front paws keep their contact points.
  const sleepSpan=1.98,cut=1.52;
  const curled=document.createElement('canvas');
  curled.width=416;curled.height=524;
  curled.getContext('2d').drawImage(sleepArt,1248,524,416,524,0,0,416,524);
  const asleep=texture(curled);
  const rest=bones.map(([x,y])=>{
    const weight=(a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
    return [weight(.73,.563,.206,.189),weight(.23,.412,.074,.085),weight(.448,.862,.10,.048)];
  });
  function sleeping(still,visibility){
    const phase=time*1.57;
    const breath=still?0:Math.sin(phase)+.16*Math.sin(phase*2);
    const beat=time%11.2;
    const twitch=still?0:Math.exp(-(((beat-5.24)/.09)**2))-.4*Math.exp(-(((beat-5.4)/.14)**2));
    const tip=still?0:Math.exp(-(((beat-8.5)/.53)**2));
    let n=0;
    for(let i=0;i<bones.length;i++){
      const [x,y]=bones[i],[ribs,ear,tail]=rest[i];
      xy[n++]=2*x-1+(1.4*ribs*breath+4*ear*twitch-2*tail*tip)/208;
      xy[n++]=1-2*y+(4*ribs*breath+2.7*ear*twitch+3.2*tail*tip-11)/262;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(body.p);gl.bindTexture(gl.TEXTURE_2D,asleep);
    draw(body,skin,xy,visibility);
  }
  // A brief glint marks the change of pose. At no point are two faces visible.
  const glint=document.createElement('canvas');glint.width=416;glint.height=524;
  const light=glint.getContext('2d');
  function dream(t){
    const u=(t-cut)/.55;
    if(Math.abs(u)>=.83)return;
    light.clearRect(0,0,416,524);
    const glow=light.createRadialGradient(206,314,0,206,314,144);
    glow.addColorStop(0,'rgba(249,218,186,.5)');glow.addColorStop(.36,'rgba(193,153,248,.26)');glow.addColorStop(1,'rgba(146,111,235,0)');
    light.globalAlpha=(1-u*u)**3;light.fillStyle=glow;
    light.fillRect(45,156,322,320);
    for(const [x,y,r,delay] of [[208,309,30,0],[163,335,10,-.19],[237,268,9,.08],[265,329,13,.17],[149,273,6,-.16],[198,369,6,.23]]){
      const fade=smooth(1-Math.abs(u-delay)/.74);
      if(!fade)continue;
      light.save();light.translate(x,y-u*28);light.scale(.69*r*fade,r*fade);
      light.globalAlpha=fade;light.fillStyle='#fff2d0';light.shadowColor='#ffcb88';light.shadowBlur=13;
      light.beginPath();light.moveTo(0,-1);
      for(let i=0;i<4;i++){light.quadraticCurveTo(.07,-.07,1,0);light.rotate(Math.PI/2)}
      light.fill();light.restore();
    }
    display(glint);
  }
  let breathTime=0,bow=0,lick=0,reach=0,hop=0,headX=0,nod=0,ear=0;
  function render(dt){
    const still=!manual&&reduced.matches,sin=Math.sin;
    // Complete an interrupted nap before starting a greeting or a victory hop.
    if(settle===0||pose==='sleep'||pose==='wake')age+=dt;
    time+=dt;
    if(still){age=1.3;time=0}
    const pulse=(at,w)=>Math.exp(-(((age-at)/w)**2)),on=name=>pose===name?1:0;
    const ease=(v,target,k)=>still?target:v+(target-v)*(1-Math.exp(-dt*k));
    const idle=time%8,pet=on('pet')*pulse(.67,.44);
    const bat=on('catch')*pulse(.48,.21);
    const wash=on('groom')*(pulse(1.17,.148)+pulse(1.76,.146)+pulse(2.57,.19));
    const pawWeight=still?0:on('groom')*smooth((age-.15)/.18)*smooth((3.95-age)/.18)
      +on('catch')*smooth(age/.14)*smooth((1.28-age)/.16);
    const jump=on('win')*(-.27*pulse(.135,.09)+pulse(.42,.16)-.23*pulse(.69,.08)+.64*pulse(.98,.15)-.12*pulse(1.22,.09));
    const groom=on('groom')*smooth((age-.14)/.85)*smooth((3.79-age)/.85);
    const waking=on('wake')*pulse(1.35,.26),stretch=on('yawn')*pulse(1.14,.62);
    const look=on('look')*smooth(age/.52)*smooth((2.45-age)/.78);
    const startle=on('surprise')*pulse(.26,.19);
    // The transition clock reverses without a pop if the user returns early.
    settle=still?sleepSpan*on('sleep'):Math.max(0,Math.min(sleepSpan,settle+dt*(pose==='sleep'?1:-1.7)));
    nap=smooth(settle/.72);
    const visibility=smooth(Math.abs(settle-cut)/.41);
    if(settle>=cut){
      sleeping(still,visibility);
      if(!still)dream(settle);
      return;
    }
    const drowsy=smooth((settle-.24)/.92);
    const breakTime=pulse(1.98,.44)+.5*pulse(3.62,.32);
    bow=ease(bow,on('eat')*smooth(age/.72)*smooth((4.47-age)/.64)*(1-.51*breakTime),4.3);
    lick=ease(lick,groom,10);
    reach=ease(reach,bat,28);
    hop=ease(hop,jump,20);
    focus=ease(focus,aim*(1-nap)*(1-bow)*(1-lick),9);
    breathTime+=dt*(1.95-.68*nap);
    const breath=still?0:sin(breathTime)+.13*sin(2*breathTime);
    const attentive=1-Math.max(nap,bow,lick);
    const surprise=on('surprise')*pulse(.35,.32);
    const eye=Math.max(smooth((nap-.05)/.55),lick*1.08,smooth((bow-.42)/.42),pet*1.55,stretch*1.6,on('blink')*pulse(.13,.08),1-sample(curves[2],idle));
    closed=ease(closed,smooth(eye),40);
    ear=ease(ear,sample(curves[1],idle)*(.76-.63*nap)+startle*18+nap*10*pulse(4,.12),23);
    lean=ease(lean,.065*focus+.105*pet*sin(age*4)+.115*look-.074*lick-.027*wash-.068*reach+.08*surprise+.05*waking,10);
    headX=ease(headX,.038*focus-.036*look-.046*reach-.081*lick-.012*wash+.027*pet,14);
    nod=ease(nod,.04*reach-.033*startle-.022*waking-.023*stretch+.027*pet-.009*hop,14);
    const lowered=bow*(.333+.009*sin(age*10.4)) +lick*(.129+.044*wash);
    const lift=nod-.009*breath+.03*drowsy;

    const jumpY=-.052*Math.max(0,hop);
    const squat=.46*bow+.115*lick+.3*Math.max(0,-hop);
    const tilt=still?0:sample(curves[0],idle)*.38*attentive+focus*3;
    if(model){
      set('ParamAngleZ',0);set('ParamAngleX',still?0:ear);set('ParamEyeLOpen',1-closed);
      model.update();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(mesh.p);gl.bindTexture(gl.TEXTURE_2D,atlas);
    gl.uniform1f(doze,nap);
    // Only deep folds slide the face down over the cloak. Apply the
    // head tilt to the shared skin so it cannot lift the hood off the collar.
    const angle=lean-tilt*Math.PI/180-.037*drowsy;
    const c=Math.cos(angle),s=Math.sin(angle);
    gl.uniform1f(lid,closed);gl.uniform1f(fold,pawWeight);
    for(const {i,points,head} of parts){
      if(i===0 && closed<=.01)continue;
      region(i);
      const a=d.vertexPositions[i];
      // Keep the base of each ear tucked under the hood as the tips turn.
      const twitch=!model&&!still&&(i===3||i===4)?(i===3?Math.max(0,ear):Math.min(0,ear))*.005:0;
      for(let k=0;k<a.length;k+=2){
        const x=a[k],y=a[k+1];
        if(head){
          points[k]=x+twitch*Math.max(0,y-.30);
          points[k+1]=y-(lowered+jumpY)*524/416;
        }else{
          points[k]=x;
          points[k+1]=y-jumpY*524/416-squat*(y+.52);
        }
      }
      draw(mesh,layers[i],points,d.opacities[i]);
    }
    const flick=still?0:(.019*sin(3.4*time)+.008*sin(6.9*time))*(.55+.45*sin(1.3*time))*(1-.86*nap);
    // The hood and clasp move together. Taper the neck movement through
    // the shoulders and torso, keeping the planted paws in place.
    const pivotY=.3055+lowered+jumpY;
    const collar=.50+.385*squat+jumpY;
    let n=0;
    for(const [x,y,tip,chest] of bones){
      const follow=1-smooth((y-collar)/(.87-collar));
      const rx=x-.5,ry=(y-pivotY)*524/416;
      const neckX=follow*(headX+(c-1)*rx-s*ry);
      const neckY=follow*(lift+(s*rx+(c-1)*ry)*416/524);
      const dx=neckX+tip*flick+chest*(x-.5)*breath*.03;
      const dy=neckY+tip*flick*.64-.006*chest*breath;
      xy[n++]=2*(x+dx)-1;xy[n++]=1-2*(y+dy);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(body.p);
    gl.bindTexture(gl.TEXTURE_2D,surface);draw(body,skin,xy,visibility);
    if(!still)dream(settle);
    if(pawWeight>0)display(limbs.gesture(pose,age,pawWeight));
    if(cat.querySelector('.jewel,.finery')){
      cat.style.setProperty('--ax',(50+100*(headX+.05*c+.216*s))+'%');
      cat.style.setProperty('--ay',(30.55+100*(lowered+lift+jumpY+.04*s-.1755*c))+'%');
      cat.style.setProperty('--tilt',angle+'rad');
    }
  }
  function tick(now){
    raf=0;if(paused||failed)return;
    const dt=Math.max(0,(now-last)/1000);
    // Draw on every refresh, including 180/240 Hz displays. Don't skip an
    // entire blink or ear flick when a long browser task stalls one frame.
    if(dt>0){last=now;render(Math.min(.05,dt))}
    if(!reduced.matches)raf=requestAnimationFrame(tick);
  }
  function start(){
    cancelAnimationFrame(raf);last=performance.now();
    if(!manual&&!paused&&!failed){render(0);if(!reduced.matches)raf=requestAnimationFrame(tick)}
  }
  render(0);
  canvas.setAttribute('aria-hidden','true');cat.querySelector('.body').prepend(canvas);cat.dataset.live=model?'yes':'atlas';
  canvas.addEventListener('webglcontextlost',()=>{failed=true;canvas.remove();delete cat.dataset.live;fallback()});
  reduced.addEventListener('change',start);
  return {
    // The review player owns its timeline. Normal site playback uses tick().
    advance(seconds){
      if(manual&&!failed&&Number.isFinite(seconds)&&seconds>=0)render(seconds);
    },
    // Reproduce the same pose on a backward seek without rendering a warmup.
    reset(sleeping=false){
      if(!manual)return;
      time=breathTime=bow=lick=reach=hop=nod=ear=aim=focus=0;
      nap=closed=sleeping?1:0;
      settle=sleepSpan*nap;lean=headX=0;
    },
    play(name){
      pose=name;age=0;
      if(!manual&&reduced.matches)start();
    },
    pause(v){if(paused!==v){paused=v;start()}},
    track(x){aim=clamp((x+1)/2)*2-1}
  };
}

// Independent artwork for the articulated limbs. Coordinates throughout are
// in the model's 416 × 524 drawing space, with the ground at y=487.
async function companionLimbs(root){
  const paws=new Image();paws.src=root+'paws.webp';await paws.decode();
  const canvas=document.createElement('canvas');canvas.width=416;canvas.height=524;
  const ctx=canvas.getContext('2d');
  const {sin,cos,PI,hypot,atan2}=Math;
  const clamp=x=>Math.min(1,Math.max(0,x));
  function smooth(x){x=clamp(x);return x*x*(3-2*x)}
  const mix=(a,b,f)=>a+(b-a)*f;
  // Prepare the limb textures once, matching the shade under the cape.
  function cut(img,x,y,w,h,dark=0){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d');
    g.drawImage(img,x,y,w,h,0,0,w,h);
    if(dark){g.globalCompositeOperation='source-atop';g.fillStyle='rgba(9,5,26,'+dark+')';g.fillRect(0,0,w,h)}
    return c;
  }
  const arm=cut(paws,58,18,157,236,.16),wrist=cut(paws,313,11,132,251,.16);
  const pads=cut(paws,48,272,179,215,.1);
  const curl=cut(paws,283,300,202,191,.08),flex=cut(paws,538,274,189,210,.13);
  function part(img,x,y,w,h,ang=0,px=.5,py=.5){
    ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.drawImage(img,-w*px,-h*py,w,h);ctx.restore();
  }
  function link(img,a,b,w,overA,overB,turn=0){
    const dx=b[0]-a[0],dy=b[1]-a[1],h=hypot(dx,dy)+overA+overB;
    part(img,a[0],a[1],w,h,atan2(-dx,dy)+turn,.5,overA/h);
  }
  function shadow(x,y,w,h,a){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(12,4,23,'+a+')');g.addColorStop(1,'rgba(12,4,23,0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  // Cubic interpolation through the authored shoulder, elbow and wrist poses.
  // Each pose carries its own rotation and depth for wrist foreshortening.
  function track(keys,t){
    let j=1;while(j<keys.length-1&&keys[j][0]<t)j++;
    const p=keys[j-1],q=keys[j],a=keys[Math.max(0,j-2)],b=keys[Math.min(keys.length-1,j+1)];
    const span=q[0]-p[0],k=clamp((t-p[0])/span);
    return p.slice(1).map((v,i)=>{
      const n=i+1,delta=q[n]-v;
      const slope=(l,r)=>delta===0?0:Math.sign(delta)*Math.min(Math.abs(delta)*1.8,Math.max(0,(r[n]-l[n])*span/(r[0]-l[0])*Math.sign(delta)));
      return mix(v,q[n],smooth(k))+k*(1-k)*((1-k)*slope(a,q)-k*slope(p,b));
    });
  }
  const rest=[186,410,192,467,0,0];
  // Elbow XY, paw XY, wrist angle, visible pads.
  const catchKeys=[[0,...rest],[.19,148,397,121,420,.65,0],[.46,132,378,94,344,2.2,1],
    [.65,134,381,91,351,2.08,1],[.88,154,398,131,421,.7,0],[1.2,...rest],[1.6,...rest]];
  // Fold the forearm inward once. The head does the work during the licks.
  const groomKeys=[[0,...rest],[.28,...rest],[.52,155,406,127,442,.68,0],
    [.72,136,397,106,378,1.96,0],[.93,139,386,151,317,3.18,0],
    [1.14,147,385,184,320,3.58,0],[1.51,146,381,179,315,3.54,0],
    [1.79,147,385,183,320,3.58,0],[2.23,144,385,175,314,3.52,0],
    [2.61,147,385,183,320,3.58,0],[2.97,144,387,173,315,3.5,0],
    [3.23,135,391,120,344,2.72,0],[3.47,149,401,114,417,1.2,0],
    [3.75,...rest],[4.2,...rest]];
  function gesture(key,t,weight){
    ctx.clearRect(0,0,416,524);
    if(!weight)return canvas;
    const grooming=key==='groom';
    const [ex,ey,px,py,angle,show]=track(grooming?groomKeys:catchKeys,t);
    const elbow=[ex,ey],w=[px+12*sin(angle),py-12*cos(angle)];
    ctx.globalAlpha=weight;
    const shoulder=[176-6*weight,346+(grooming?7*weight:0)];
    shadow(ex+6,ey+9,43,39,.34);
    link(arm,shoulder,elbow,71,32,29);
    // When the paw turns towards the camera the wrist tucks behind it.
    // Let the pieces overlap rather than compressing the painted fur.
    const tuck=Math.max(0,50-hypot(w[0]-ex,w[1]-ey));
    link(wrist,elbow,w,67,27+tuck*.4,22+tuck*.6);
    const turn=smooth((angle-1.86)/.64);
    if(grooming&&turn>.01){
      if(turn<1)part(flex,px,py,52,51,angle);
      ctx.globalAlpha=weight*turn;
      ctx.save();ctx.translate(px,py);ctx.rotate(angle-3.53);ctx.scale(-1,1);
      part(curl,0,0,60,55);ctx.restore();
    }else{
      if(show<1)part(flex,px,py,55,51,angle);
      if(show>0){ctx.globalAlpha=weight*show;part(pads,px,py,55,57,angle-PI)}
    }
    ctx.globalAlpha=1;
    return canvas;
  }
  return {gesture};
}
