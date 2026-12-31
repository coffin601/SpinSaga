const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(require.resolve("../"+file), "utf8");
const page = read("index.html"), worker = read("sw.js");
const css = read("citadel.css") + read("scenery.css");
assert.doesNotMatch(page + worker + css, /scenery\.js|aether\.webp|data-quest-genre|--landscape\b/);
assert.match(css, /--saga-landscape:\s*url\(quest-rpg\.webp\)/);
const backgrounds = [...css.matchAll(/\.citadel\s*\{([^}]*background(?:-image)?:[^}]*)\}/g)];
assert(backgrounds.length >= 2);
for (const [,rule] of backgrounds) assert(rule.includes("var(--saga-landscape)"));
assert.equal(worker.split('"quest-rpg.webp"').length, 2);
assert.equal(fs.readFileSync(require.resolve("../quest-rpg.webp")).toString("ascii",8,12),"WEBP");
assert(worker.includes(page.match(/href="(scenery\.css\?v=[^"]+)"/)[1]));
assert(worker.includes(page.match(/href="citadel\.css(\?v=[^"]+)"/)[1]));
console.log("Verified fixed desktop, mobile and offline artwork.");

// The shell landscape must not double as game art, including offline.
const layout=read("interface.css"), quests=read("quest-loop.css");
assert.doesNotMatch(layout+quests+worker,/sky-(falls|tide|wood|rose)\.webp/);
assert.doesNotMatch(css,/is-box-fallback[^{]*\{[^}]*--saga-landscape/);
assert.match(quests,/url\(quest-cartridge\.webp\)/);
assert.match(css,/is-box-fallback\s*\{[^}]*url\(quest-cartridge\.webp\)/);
assert(worker.includes('"quest-cartridge.webp"'));
assert(worker.includes(page.match(/href="(quest-loop\.css\?v=[^"]+)"/)[1]));
assert.equal(fs.readFileSync(require.resolve("../quest-cartridge.webp")).toString("ascii",8,12),"WEBP");

const vm=require("node:vm");
const part=(a,b)=>page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)));
const listeners={}, hero="https://example.org/wide.webp";
const ctx=vm.createContext({
  URL,sgdbCached:g=>g.i===2?{hero}:null,esc:s=>s,
  document:{addEventListener:(name,fn)=>listeners[name]=fn,querySelector:()=>null,
    querySelectorAll:selector=>selector==='img[data-game-hero="1"]'?[card,banner]:[]}
});
vm.runInContext(part("  function sgdbSafeURL(","  function sgdbSaveCache(")+
  part("  function gameHeroHTML(","  function testSGDBBridge(")+
  part("  var loadedURLs =","  // ---------------------------------------------------------------- render: consoles"),ctx);
assert.match(ctx.gameHeroHTML({i:2},"q-hero"),/hidden .*src="https:\/\/example.org\/wide.webp"/);
assert.doesNotMatch(ctx.gameHeroHTML({i:1},"q-hero"),/ src=/);
function image(stage) {
  const classes=new Set(stage?["game-artwork-stage","is-box-fallback"]:["q-banner"]);
  const panel={classList:{contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}};
  return {classes,tagName:"IMG",hidden:true,parentNode:panel,closest:()=>panel,
    hasAttribute:k=>k==="data-game-hero",naturalWidth:1400};
}
const card=image(true),banner=image(false);
ctx.applySGDBArtwork({i:3},{hero});
assert.equal(banner.src,undefined);
ctx.applySGDBArtwork({i:1},{hero});
for (const target of [card,banner]) {
  assert.equal(target.src,hero);
  assert(target.hidden);
  listeners.load({target});
  assert(!target.hidden && target.classes.has("has-hero-art"));
  assert(!target.classes.has("is-box-fallback"));
  listeners.error({target});
  assert(target.hidden && !target.classes.has("has-hero-art"));
}
assert(card.classes.has("is-box-fallback"));
const layer={style:{},classList:new Set()};
const src="https://example.org/cover.png";
listeners.load({target:{tagName:"IMG",naturalWidth:240,currentSrc:src,
  getAttribute:name=>name==="src"?src:null,classList:new Set(),
  parentNode:{classList:{contains:name=>name==="cover"}},closest:()=>({querySelector:()=>layer})}});
assert.equal(layer.style.backgroundImage,'url("'+src+'")');
assert(layer.classList.has("has-cover"));
console.log("Game banners use matching artwork and recover from missing images.");
