const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file => fs.readFileSync(require.resolve("../" + file), "utf8");
const html = read("index.html"), sw = read("sw.js");
for (const file of ["companion.js", "familiar-live/rig.js"]) {
  const src = html.split('src="' + file + '?')[1].split('"')[0];
  assert(sw.includes('"' + file + '?' + src + '"'));
}

// Exercise the real render loop without a network connection or GPU. Capture
// the skin vertices submitted for each refresh, rather than counting timers.
let next, canvas, script, listener;
const skin = [];
const gl = new Proxy({
  DYNAMIC_DRAW:1, FRAMEBUFFER_COMPLETE:2,
  checkFramebufferStatus:()=>2, getShaderParameter:()=>true, getProgramParameter:()=>true,
  bufferData(target,points,usage) {
    if (usage!==1 || points.length<100) return;
    assert(points.every(Number.isFinite));
    skin.push(points.slice());
  }
}, {get:(obj,key)=>obj[key] ?? (()=>{})});
const reduced = {matches:false, addEventListener:(type,fn)=>listener=fn};
const env = {
  window:{}, location:{hostname:"127.0.0.1"}, performance:{now:()=>0},
  setTimeout,clearTimeout,matchMedia:()=>reduced,
  requestAnimationFrame(fn){assert(!next);next=fn;return 1},
  cancelAnimationFrame(){next=null},
  document:{
    head:{append(node){script=node;node.onerror()}},
    createElement:()=>({
      getContext:type=>type==="webgl"?gl:{drawImage(){},fillRect(){}},
      setAttribute(){},addEventListener(){}
    })
  },
  Image:class {async decode(){}},
  fetch:async name=>({ok:true,json:()=>JSON.parse(read(name))})
};
const cat = {dataset:{},querySelector:key=>key===".body"?{prepend:c=>canvas=c}:null};
vm.runInNewContext(read("familiar-live/rig.js"),env);
(async()=>{
  const rig=await env.familiarRig(cat,()=>assert.fail("Unexpected context loss"));
  assert.equal(script.src,"familiar-live/live2dcubismcore.min.js");
  assert.equal(cat.dataset.live,"atlas");
  assert.equal(canvas.width,416);
  rig.pause(false);
  rig.play("pet");
  const initial=skin.length;
  for(let i=1;i<=120;i++){
    const frame=next;
    next=null;
    frame(i*1000/240);
    assert.equal(skin.length,initial+i);
    assert.notDeepEqual(skin.at(-1),skin.at(-2));
  }
  rig.pause(true);
  assert(!next);
  rig.pause(false);
  reduced.matches=true;
  listener();
  assert(!next);
  reduced.matches=false;
  listener();
  assert(next);
  console.log("Stella passed offline animation, high refresh, pause and reduced motion tests.");
})().catch(error=>{console.error(error);process.exitCode=1});
