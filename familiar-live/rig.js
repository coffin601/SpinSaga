/* This renderer targets Familiar's seven normal-blended meshes and single atlas. */
async function familiarRig(cat, fallback) {
  const root='familiar-live/', canvas=document.createElement('canvas');
  const load=async(name,json=false)=>{
    const res=await fetch(root+name);
    if(!res.ok)throw Error(name);
    return json?res.json():res.arrayBuffer();
  };
  const img=new Image();img.src=root+'texture_00.png';
  const [bytes,motion]=await Promise.all([load('Familiar.moc3'),load('Curious.motion3.json',true),img.decode()]);
  const script=document.getElementById('cubism-core');
  if(script&&!window.Live2DCubismCore){
    await new Promise(resolve=>{
      script.addEventListener('load',resolve,{once:true});
      script.addEventListener('error',resolve,{once:true});
      setTimeout(resolve,12000);
    });
  }
  const core=window.Live2DCubismCore;
  if(!core)throw Error('Cubism Core unavailable');
  const moc=core.Moc.fromArrayBuffer(bytes), model=core.Model.fromMoc(moc);
  model.update();
  const d=model.drawables, info=model.canvasinfo;
  const order=d.ids.map((_,i)=>i).sort((a,b)=>model.renderOrders[a]-model.renderOrders[b]);
  canvas.width=info.CanvasWidth;canvas.height=info.CanvasHeight;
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
      uniform float alpha,part,lid,fold;
      uniform vec4 box;
      uniform vec2 clasp;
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
        if(part==2.)opacity*=1.-smoothstep(.467,.482,local.y);
        if(part==6.){
          opacity*=smoothstep(.417,.428,local.y);
          // Fold the sleeve beneath the raised foreleg.
          float inset=(1.-smoothstep(.051,.069,abs(local.x-.411)))*smoothstep(.62,.73,local.y);
          vec2 under=vec2(.309+.38*(local.x-.414),.70+.42*(local.y-.66));
          vec4 fur=texture2D(atlas,box.xy+under*box.zw);
          ink=mix(ink,vec4(fur.rgb*.68,fur.a),fold*inset*(1.-smoothstep(.872,.884,local.y)));
          float contact=smoothstep(.835,.9,local.y);
          ink=mix(ink,vec4(.083,.049,.123,1.),contact*fold*inset);
          opacity*=1.-fold*inset*smoothstep(.897,.928,local.y);
        }
        if(part==7.){
          vec2 q=(local-vec2(.415,.817))/vec2(.064,.116);
          opacity*=1.-smoothstep(.86,1.,length(q));
        }
        // Engraved silver clasp in unwarped cloth coordinates. The final
        // skin pass carries it through the same deformation as the cloak.
        if(part<0.){
          vec2 q=(vec2(tex.x,1.-tex.y)-clasp)*vec2(416.,524.);
          if(abs(q.x)<30. && abs(q.y)<36.){
            // Pull the neighbouring purple folds under the small silver pin.
            vec2 patchOffset=vec2(sign(q.x)*max(0.,24.-abs(q.x))*.85/416.,0.);
            float cloth=1.-smoothstep(16.,23.,length(q));
            ink=mix(ink,texture2D(atlas,tex+patchOffset),cloth*(1.-smoothstep(.015,.07,fold)));
            q*=1.95;
            float x=abs(q.x), y=q.y;
            float edge=min(32.-abs(y),min(24.+(y+12.)*.55-x,24.-(y+12.)*.23-x));
            float gleam=.5+.5*cos(.13*y+.08*q.x);
            vec3 silver=mix(vec3(.30,.30,.43),vec3(1.,.99,1.),gleam);
            if(edge>2. && edge<4.)silver=vec3(.22,.18,.34);
            if(edge>=4. && edge<6.)silver=vec3(.94,.94,1.);
            if(edge>=6.)silver=mix(vec3(.34,.33,.49),vec3(.85,.87,.99),1.-gleam*.7-step(0.,q.x)*.19);
            if(x*.24+abs(y+3.)*.09<1.)silver=vec3(.99,.98,1.);
            if(edge<1.)silver=vec3(.12,.08,.21);
            float open=1.-smoothstep(.032,.09,fold);

            ink=mix(ink,vec4(silver,1.),open*smoothstep(-.8,.3,edge));
          }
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
  const part=loc('part'),box=loc('box'),lid=loc('lid'),fold=loc('fold');
  const body=program('gl_Position=vec4(pos,0.,1.);');
  const clasp=gl.getUniformLocation(body.p,'clasp'),cover=gl.getUniformLocation(body.p,'fold');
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
    bones.push([x,y,smooth((.91-y)/.54),weight(.35,.84,.13,.16),weight(.68,.88,.15,.086),weight(.53,.38,.04,.026),weight(.5,.6,.24,.22)]);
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
  const slots=model.parameters.ids;
  const set=(id,v)=>model.parameters.values[slots.indexOf(id)]=v;
  const parts=order.map(i=>({i,points:new Float32Array(d.vertexPositions[i].length),head:[0,2,3,4].includes(i)}));
  // The clasp belongs behind the hood as the kitten curls up.
  parts.splice(2,0,parts.splice(parts.findIndex(q=>q.i===1),1)[0]);
  const pawPoints=new Float32Array(8);
  function region(i){
    gl.uniform1f(part,i);
    const uv=d.vertexUvs[i===7?6:i];
    gl.uniform4f(box,uv[2],uv[1],uv[0]-uv[2],uv[5]-uv[1]);
  }
  let stride=0,heading=0,walk=0;
  let breathTime=0,bow=0,lick=0,reach=0,hop=0,headX=0,nod=0,ear=0;
  const yarn=cat.querySelector('.yarn');
  // The two strikes and the landings share the sound score's timeline.
  const arcs=[[0,.91,0],[.69,.25,0],[.94,.07,.14],[1.27,.25,.07],[1.57,.73,.23],[1.77,.88,.07],[2.25,1.1,0]];
  function roll(t){
    const n=arcs.findIndex(a=>a[0]>t);
    if(n<1){yarn.style.opacity=0;return 1}
    const [at,x]=arcs[n-1],[end,to,h]=arcs[n],u=clamp((t-at)/(end-at));
    const pos=x+(to-x)*u;
    yarn.style.opacity=String(smooth(t/.12)*smooth((2.25-t)/.28));
    yarn.style.transform='translate('+((pos-.085)*100/.15)+'%,'+(-4*h*u*(1-u)*840)+'%) rotate('+(pos*760)+'deg)';
    return pos*2-1;
  }
  function render(dt){
    const still=reduced.matches,sin=Math.sin;
    age+=dt;time+=dt;
    if(still){age=1.3;time=0}
    const pulse=(at,w)=>Math.exp(-(((age-at)/w)**2)),on=name=>pose===name?1:0;
    const ease=(v,target,k)=>still?target:v+(target-v)*(1-Math.exp(-dt*k));
    const idle=time%8,play=on('play'),pet=on('pet')*pulse(.67,.44);
    const bat=play*(pulse(.65,.112)+pulse(1.23,.106))+on('catch')*pulse(.12,.095);
    const jump=on('win')*(pulse(.38,.165)+.63*pulse(.94,.15));
    const groom=on('groom')*smooth(age/.52)*smooth((3.25-age)/.53);
    const waking=on('wake')*pulse(.8,.28),stretch=on('yawn')*pulse(1.14,.62);
    const look=on('look')*smooth(age/.52)*smooth((2.45-age)/.78);
    const startle=on('surprise')*pulse(.26,.19);
    const target=walk?heading*walk:play&&!still?roll(age):aim;
    if(still&&play)yarn.style.opacity=0;
    // Independent follow-through lets a new gesture interrupt a previous one.
    nap=ease(nap,on('sleep'),pose==='sleep'?2.2:3.5);
    const breakTime=smooth((sin(age*1.34)-.58)/.41);
    bow=ease(bow,on('eat')*(1-.55*breakTime),4.3);
    lick=ease(lick,groom,10);
    reach=ease(reach,bat,28);
    hop=ease(hop,jump,20);
    focus=ease(focus,target*(1-nap)*(1-bow),9);
    breathTime+=dt*(1.95-.68*nap+.52*play);
    const breath=still?0:sin(breathTime)+.13*sin(2*breathTime);
    const attentive=1-Math.max(nap,bow,lick);
    const surprise=on('surprise')*pulse(.35,.32);
    const eye=Math.max(smooth((nap-.05)/.55),lick*.93,smooth((bow-.42)/.42),pet*1.55,stretch*1.6,on('blink')*pulse(.13,.08),1-sample(curves[2],idle));
    closed=ease(closed,smooth(eye),40);
    ear=ease(ear,sample(curves[1],idle)*(.76-.63*nap)+startle*18+nap*12*pulse(4,.12),23);
    lean=ease(lean,.065*focus+.105*pet*sin(age*4)+.115*look-.205*nap-.135*lick-.10*reach+.08*surprise+.05*waking,10);
    headX=ease(headX,.038*focus-.036*look-.055*reach-.055*lick+.027*pet-.037*nap,14);
    nod=ease(nod,.04*reach-.033*startle-.022*waking-.023*stretch+.027*pet-.009*hop,14);
    const lowered=.324*nap+bow*(.472+.013*sin(age*10.4)) +lick*(.194+.025*sin(age*8.1));
    const lift=nod-.009*breath;
    const step=Math.sin(stride)*walk;
    const jumpY=-.036*hop-.017*Math.abs(step);
    const squat=.51*nap+.69*bow+.34*lick;
    const tilt=still?0:sample(curves[0],idle)*.38*attentive+focus*3;
    set('ParamAngleZ',0);set('ParamAngleX',still?0:ear);set('ParamEyeLOpen',1-closed);
    model.update();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(mesh.p);gl.bindTexture(gl.TEXTURE_2D,atlas);
    // Only deep folds slide the face down over the cloak. Apply the
    // head tilt to the shared skin so it cannot lift the hood off the collar.
    const angle=lean-tilt*Math.PI/180;
    const c=Math.cos(angle),s=Math.sin(angle);
    const pawLift=Math.max(lick,reach);
    gl.uniform1f(lid,closed);gl.uniform1f(fold,pawLift);
    for(const {i,points,head} of parts){
      region(i);
      const a=d.vertexPositions[i];
      for(let k=0;k<a.length;k+=2){
        const x=a[k],y=a[k+1];
        if(head){
          points[k]=x;
          points[k+1]=y-(lowered+jumpY)*524/416;
        }else{
          points[k]=x;
          points[k+1]=y-jumpY*524/416-squat*(y+.52);
        }
      }
      draw(mesh,layers[i],points,d.opacities[i]);
    }
    if(lowered+lift<.095){
      region(1);
      draw(mesh,layers[1],parts[2].points,1-smooth((lowered+lift-.032)/.063));
    }
    if(pawLift>.005){
      region(7);
      const a=d.vertexPositions[6],angle=2.54*lick+1.25*reach;
      const ca=Math.cos(angle),sa=Math.sin(angle);
      for(let k=0;k<8;k+=2){
        const x=a[k]+.085,y=a[k+1]+.399;
        pawPoints[k]=ca*x-sa*y-.085-.112*reach-.034*lick;
        pawPoints[k+1]=sa*x+ca*y-.399+.16*lick+.025*reach;
      }
      draw(mesh,layers[6],pawPoints,smooth(pawLift*1.45));
    }
    const flick=still?0:(.019*sin(3.4*time)+.008*sin(6.9*time))*(.55+.45*sin(1.3*time))*(1-.86*nap);
    // The hood and clasp move together. Taper the neck movement through
    // the shoulders and torso, keeping the planted paws in place.
    const pivotY=.3055+lowered+jumpY;
    const collar=.50+.385*squat+jumpY;
    let n=0;
    for(const [x,y,w,paw,tip,mouth,chest] of bones){
      const follow=1-smooth((y-collar)/(.87-collar));
      const rx=x-.5,ry=(y-pivotY)*524/416;
      const neckX=follow*(headX+(c-1)*rx-s*ry);
      const neckY=follow*(lift+(s*rx+(c-1)*ry)*416/524);
      // Alternate the leading and planted forepaws, with a smaller counter-swing at the hips.
      const ankles=smooth((y-.65)/.24);
      const side=1-2*smooth((x-.45)/.07);
      const swing=side*step;
      const hip=1-smooth((Math.abs(x-.47)-.095)/.115);
      const advance=heading*walk*Math.cos(stride)*side;
      const dx=neckX-.057*advance*ankles*(hip-.32)-.017*paw*reach+tip*flick+chest*(x-.5)*breath*.03;
      const dy=neckY+ankles*(.017*Math.abs(step)-.058*Math.max(0,swing)*hip-.021*Math.max(0,-swing)*(1-hip))-.018*paw*reach-.02*paw*lick+tip*flick*.64-.006*chest*breath;
      xy[n++]=2*(x+dx)-1;xy[n++]=1-2*(y+dy);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(body.p);
    gl.uniform2f(clasp,224/416,270/524+jumpY+.37*squat);
    gl.uniform1f(cover,lowered+lift);
    gl.bindTexture(gl.TEXTURE_2D,surface);draw(body,skin,xy,1);
    cat.style.setProperty('--ax',(50+100*(headX+.05*c+.216*s))+'%');
    cat.style.setProperty('--ay',(30.55+100*(lowered+lift+jumpY+.04*s-.1755*c))+'%');
    cat.style.setProperty('--tilt',angle+'rad');
  }
  function tick(now){
    raf=0;if(paused||failed)return;
    const dt=Math.max(0,(now-last)/1000);
    if(dt>.006){last=now;render(Math.min(.18,dt))}
    if(!reduced.matches)raf=requestAnimationFrame(tick);
  }
  function start(){
    cancelAnimationFrame(raf);last=performance.now();
    if(!paused&&!failed){render(0);if(!reduced.matches)raf=requestAnimationFrame(tick)}
  }
  render(0);
  canvas.setAttribute('aria-hidden','true');cat.querySelector('.body').prepend(canvas);cat.dataset.live='yes';
  canvas.addEventListener('webglcontextlost',()=>{failed=true;canvas.remove();delete cat.dataset.live;fallback()});
  reduced.addEventListener('change',start);
  return {stride(phase,dir,amount){stride=phase;heading=dir;walk=amount},play(name){pose=name;age=0;last=performance.now();if(name!=='play')yarn.removeAttribute('style');if(reduced.matches)start()},pause(v){if(paused!==v){paused=v;start()}},track(x){aim=clamp((x+1)/2)*2-1}};
}
