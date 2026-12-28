// All dealers use a 476 x 444 stage. The upper spine,
// skull, two ears and three tail joints share the same skinned surface.
const DealerCat = (() => {
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const pulse=(t,center,width)=>smooth(1-Math.abs(t-center)/width);
  const {sin,cos}=Math;
  function pose(t,aimX,aimY,gesture,age,drawAge) {
    const pet=gesture==="pet", win=gesture==="win", push=gesture==="push";
    const notice=gesture==="hello" || gesture==="loss";
    const bow=pet ? pulse(age,.73,.7) : win ? pulse(age,.68,.33) :
      notice ? pulse(age,.45,.41) : 0;
    const perk=win ? pulse(age,.28,.28)+.5*pulse(age,.99,.28) : 0;
    const curious=pulse(t%11,3.6,1.7)-.7*pulse(t%11,8.3,1.4);
    const cards=pulse(drawAge,.38,.38)+.46*pulse(drawAge,.86,.36);
    const lean=pet ? pulse(age,.83,.8) : push ? pulse(age,.63,.6) : 0;
    const flick=pulse(t%6.7,1.45,.135)+.62*pulse(t%6.7,1.7,.12);
    const twitch=pulse(t%8.3,4.7,.17);
    const blink=Math.max(pulse(t%9.4,2.42,.16),pulse(t%9.4,6.9,.145),
      pulse(t%9.4,7.23,.11),pet?1.65*bow:0,win?1.3*bow:notice?bow:0);
    const x=aimX+.32*curious+.35*cards;
    const y=aimY+.18*sin(t*.93)+.84*cards;
    const breath=sin(1.95*t)+.13*sin(3.9*t);
    const swish=sin(t*1.56)+.26*sin(t*3.12+.25);
    return {
      eyes:[clamp(blink),x,y],
      head:[.095*x,.068*y+.075*bow,-.093*curious+.052*aimX-.14*lean-.075*perk,
        7*bow+3*cards-2.5*perk+1.2*sin(t*1.73)],
      body:[breath,1.75*sin(t*1.04)+4*aimX,1.7*perk],
      ears:[-.19*flick-.14*lean+.08*perk,.17*twitch+.095*lean-.1*perk+.09*cards],
      tail:[.102*swish,.122*sin(t*1.56-.78)+.076*lean,
        .21*sin(t*1.56-1.51)+.075*cos(3.5*t)+.17*perk]
    };
  }

  function rig(canvas,img,tableId) {
    const gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,powerPreference:"low-power"});
    if (!gl) throw Error("No WebGL");
    const program=gl.createProgram();
    function shader(type,src) {
      const part=gl.createShader(type);
      gl.shaderSource(part,src); gl.compileShader(part);
      if (!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
      gl.attachShader(program,part);
      gl.deleteShader(part);
    }
    shader(gl.VERTEX_SHADER,`
      uniform bool poker,keno;
      attribute vec2 rest;
      varying highp vec2 uv;
      uniform vec4 head;
      uniform vec3 body,tail;
      uniform vec2 ears;
      mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      vec2 hinge(vec2 p,vec2 joint,float a){return joint+rotate(a)*(p-joint);}
      void main(){
        uv=rest;
        vec2 p=rest;
        // Keep the forepaws anchored and let the lapels rise with the ribs.
        float torso=(1.-smoothstep(235.,375.,p.y))*(1.-smoothstep(290.,324.,p.x));
        float chest=torso*smoothstep(172.,270.,p.y);
        p.x+=.022*(p.x-223.)*body.x*chest+body.y*torso;
        p.y-=(3.25*body.x+body.z)*torso;
        // Pin each ear to its own base. Raise the face off the skull using
        // ellipsoid depth so nose, whiskers and cheeks turn at different rates.
        float mask=poker ? 1.-smoothstep(165.,222.,rest.y) : 1.-smoothstep(173.,228.,rest.y);
        float left=(1.-smoothstep(53.,98.,rest.y))*(1.-smoothstep(221.,250.,rest.x));
        float right=(1.-smoothstep(76.,122.,rest.y))*smoothstep(257.,304.,rest.x);
        if(keno){
          left=(1.-smoothstep(60.,106.,rest.y))*(1.-smoothstep(184.,210.,rest.x));
          right=(1.-smoothstep(84.,123.,rest.y))*smoothstep(214.,261.,rest.x);
        }
        p=hinge(p,keno?vec2(161.,89.):poker?vec2(191.,87.):vec2(197.,85.),ears.x*left);
        p=hinge(p,keno?vec2(264.,106.):poker?vec2(289.,100.):vec2(293.,105.),ears.y*right);
        vec2 face=(rest-(keno?vec2(200.,124.):vec2(232.,123.)))/(poker?vec2(122.,107.):vec2(108.,103.));
        float depth=64.*max(0.,1.-dot(face,face))+
          16.*(1.-smoothstep(2.,38.,distance(rest,keno?vec2(217.,143.):vec2(250.,146.))));
        vec3 skull=vec3(p-vec2(224.,169.),depth);
        skull.xz=rotate(-head.x)*skull.xz;
        skull.yz=rotate(-head.y)*skull.yz;
        skull.xy=rotate(head.z)*skull.xy;
        p=mix(p,skull.xy+vec2(224.,169.+head.w),mask);
        // Bend the tail from tip to root. The weight boundary follows the
        // gap between the tail and the right haunch, clear of the white tip.
        float base=smoothstep(282.,311.+11.*smoothstep(300.,376.,rest.y),rest.x)
          *smoothstep(186.,219.,rest.y);
        base*=smoothstep(296.,327.,rest.x+max(0.,300.-rest.y)*.6);
        float mid=1.-smoothstep(272.,361.,rest.y);
        float tip=(1.-smoothstep(329.,388.,rest.x))*(1.-smoothstep(280.,319.,rest.y));
        if (keno) {
          // The Siamese tail arches behind her haunch and curls back toward the cape.
          base=.62*smoothstep(247.,298.,rest.x)*smoothstep(143.,182.,rest.y);
          base*=smoothstep(296.,321.,rest.x+max(0.,306.-rest.y)*.52);
          tip=(1.-smoothstep(336.,392.,rest.x))*(1.-smoothstep(224.,283.,rest.y));
          p=hinge(p,vec2(355.,203.),tail.z*tip*base);
        } else if (poker) {
          // The longhair's plume curls up behind her right shoulder.
          base=smoothstep(286.,310.,rest.x)*smoothstep(166.,205.,rest.y);
          mid=1.-smoothstep(268.,378.,rest.y);
          tip=1.-smoothstep(225.,300.,rest.y);
          p=hinge(p,vec2(367.,261.),tail.z*.55*tip*base);
        } else p=hinge(p,vec2(365.,252.),tail.z*tip*base);
        p=hinge(p,vec2(373.,316.),tail.y*mid*base);
        p=hinge(p,vec2(308.,381.),tail.x*base*(poker ? .67 : 1.));
        gl_Position=vec4(p/vec2(238.,-222.)+vec2(-1.,1.),0.,1.);
      }`);
    shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      varying vec2 uv;
      uniform sampler2D portrait;
      uniform vec3 eyes;
      uniform bool poker,keno;
      vec3 tex(vec2 p){
        vec2 coord=p/vec2(476.,444.);
        if(poker || keno){
          // Original sheet is 1254 square. Map one bottom portrait, y=603..1254
          // uniformly onto the stage, clamping at the adjacent portrait.
          coord=(p-vec2(238.,0.))*(651./444.)+vec2(313.5,603.);
          coord=clamp(coord,vec2(.5,603.5),vec2(626.5,1253.5));
          if(keno) coord.x+=627.;
          coord/=1254.;
        }
        return texture2D(portrait,coord).rgb;
      }
      // Eye contours in local coordinates. The upper lid travels further
      // than the lower one and the lash follows the moving boundary.
      vec3 eye(vec2 d,vec2 axis,vec2 size,vec3 colour){
        vec2 q=vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)))/size;
        float curve=max(0.,1.-q.x*q.x);
        float top=-.79*curve,bottom=1.04*curve;
        float inEye=smoothstep(-.12,.06,min(q.y-top,bottom-q.y))*(1.-smoothstep(.9,1.04,abs(q.x)));
        if(inEye<=0.) return colour;
        float iris=inEye*(1.-smoothstep(.24,.84,abs(q.x)));
        vec3 looking=tex(uv-eyes.yz*vec2(2.4,1.5)*iris);
        float close=eyes.x;
        float seam=.51*curve;
        float upper=mix(top,seam,close),lower=mix(bottom,seam,close);
        float opening=smoothstep(-.06,.09,min(q.y-upper,lower-q.y))*(1.-smoothstep(.9,1.,close));
        vec3 fur=tex(uv-vec2(0.,size.y*1.65+q.y*size.y*.75))*.84;
        float lash=1.-smoothstep(.05,.23,abs(q.y-upper));
        vec3 lid=mix(fur,vec3(.044,.024,.05),lash);
        return mix(looking,lid,(1.-opening)*inEye*smoothstep(0.,.11,close));
      }
      void main(){
        vec3 colour=tex(uv);
        // Poker dealer keeps her signature wink. Only the copper eye tracks play.
        if(keno) {
          if(uv.x>162. && uv.x<210. && uv.y>94. && uv.y<138.)
            colour=eye(uv-vec2(186.6,116.),vec2(.805,.593),vec2(20.3,8.1),colour);
          if(uv.x>222. && uv.x<261. && uv.y>119. && uv.y<150.)
            colour=eye(uv-vec2(242.3,133.6),vec2(.975,-.222),vec2(15.2,7.3),colour);
        } else if(poker) {
          if(uv.x>191. && uv.x<242. && uv.y>94. && uv.y<139.)
            colour=eye(uv-vec2(216.4,116.5),vec2(.833,.553),vec2(18.8,10.1),colour);
        } else if(uv.x>192. && uv.x<240. && uv.y>94. && uv.y<139.)
          colour=eye(uv-vec2(216.,115.5),vec2(.816,.578),vec2(22.,8.9),colour);
        if(!poker && !keno && uv.x>259. && uv.x<297. && uv.y>125. && uv.y<155.)
          colour=eye(uv-vec2(278.,138.),vec2(.996,-.09),vec2(15.2,7.5),colour);
        gl_FragColor=vec4(colour,1.);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program,"poker"),tableId==="poker-table"?1:0);
    gl.uniform1i(gl.getUniformLocation(program,"keno"),tableId==="keno-table"?1:0);
    const points=[],indices=[];
    const nx=119,ny=111;
    for(let y=0;y<=ny;y++) for(let x=0;x<=nx;x++){
      const i=y*(nx+1)+x;
      points.push(x*4,y*4);
      if(x<nx && y<ny) indices.push(i,i+1,i+nx+1,i+1,i+nx+2,i+nx+1);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
    const rest=gl.getAttribLocation(program,"rest");
    gl.enableVertexAttribArray(rest);
    gl.vertexAttribPointer(rest,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const locations=Object.keys(pose(0,0,0,"",0,0)).map(k=>[k,gl.getUniformLocation(program,k)]);
    return state=>{
      gl.clearColor(.06,.028,.15,1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for(const [key,location] of locations) {
        const v=state[key];
        gl["uniform"+v.length+"fv"](location,v);
      }
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    };
  }
  function mount(table,reduced) {
    if (typeof IntersectionObserver==="undefined") return {play(){}};
    const seat=table.querySelector(".bj-portrait");
    const image=seat.querySelector("img");
    const canvas=document.createElement("canvas");
    canvas.width=476;canvas.height=444;
    canvas.setAttribute("aria-hidden","true");
    const pet=seat.querySelector(".bj-pet");
    let render=null,visible=false,loading=false,failed=false;
    let t=0,last=0,frame=0,aimX=0,aimY=0,x=0,y=0;
    let gesture="hello",since=0,drawn=-10;
    function play(key) {
      if (key==="cards") { drawn=t; return; }
      if (key==="pet" && gesture==="pet" && t-since<1.6) return;
      gesture=key; since=t;
    }
    function tick(now) {
      frame=requestAnimationFrame(tick);
      if (now-last<13) return;
      const dt=Math.min(.08,(now-last)/1000);
      last=now;t+=dt;
      const follow=1-Math.exp(-dt*6);
      x+=(aimX-x)*follow;y+=(aimY-y)*follow;
      render(pose(t,x,y,gesture,t-since,t-drawn));
      if (!canvas.isConnected) seat.insertBefore(canvas,pet);
      seat.classList.add("is-live");
    }
    function update() {
      const active=visible&&!document.hidden&&!reduced.matches&&!failed;
      if (!active) {
        cancelAnimationFrame(frame);
        frame=0;
        seat.classList.remove("is-live");
        pet.hidden=true;
        aimX=aimY=0;
        return;
      }
      if (frame || loading) return;
      if (render) {
        last=performance.now();
        pet.hidden=false;
        frame=requestAnimationFrame(tick);
        return;
      }
      loading=true;
      image.decode().then(()=>{
        render=rig(canvas,image,table.id);
      }).catch(()=>{
        failed=true;
      }).finally(()=>{ loading=false; update(); });
    }
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      update();
    });
    observer.observe(seat);
    document.addEventListener("visibilitychange",update);
    reduced.addEventListener("change",update);
    canvas.addEventListener("webglcontextlost",e=>{
      e.preventDefault();failed=true;render=null;update();
    });
    canvas.addEventListener("webglcontextrestored",()=>{failed=false;update();});
    table.addEventListener("pointermove",e=>{
      if (!frame || e.pointerType==="touch") return;
      const box=seat.getBoundingClientRect();
      aimX=2*clamp(.5+(e.clientX-box.left-box.width/2)/600)-1;
      aimY=2*clamp(.5+(e.clientY-box.top-box.height*.3)/700)-1;
    });
    table.addEventListener("pointerleave",()=>{aimX=aimY=0;});
    pet.onclick=()=>play("pet");
    return {play};
  }
  return {pose,mount};
})();
if (typeof module!=="undefined") module.exports=DealerCat;
