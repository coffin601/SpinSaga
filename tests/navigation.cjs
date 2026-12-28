const assert = require("node:assert/strict");
const vm = require("node:vm");
const page = require("node:fs").readFileSync(require.resolve("../index.html"), "utf8");
const part = (a,b) => page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)));
const S = {challenge:{quest:{playUnits:165},i:12}, journal:{paid:75}};
const original = JSON.stringify(S);
for (const tab of ["casino","games","achievements","spin","more","challenge","unknown"]) {
  let shown, entrance = 0;
  const ctx = {S, rolling:false, raRefresh(){}, renderCasinoBalance(){}, showCasinoEntrance(){entrance++},
    document:{querySelectorAll:()=>[],documentElement:{setAttribute:(k,v)=>shown=v}},
    sagaStore:{getItem:()=>tab,setItem(){}}};
  vm.runInNewContext(part("  var VIEW_KEY =", "  function renderPlatforms") + page.match(/^  setView\(.*true\);$/m)[0],ctx);
  assert.equal(shown,tab==="unknown"?"spin":tab);
  assert.equal(entrance,Number(tab==="casino"));
}
const storage = new Map([["spinSagaCasinoTutorialV1","done"],["profile",original]]);
const nodes = {}, $ = id => nodes[id] ||= {focus(){},addEventListener(k,f){this[k]=f},querySelector(){return null}};
let unlocked=false;
const ctx = vm.createContext({S,$,devOn:()=>unlocked,casinoEnteredThisLoad:true,toast(){},
  localStorage:{getItem:k=>storage.get(k),removeItem:k=>storage.delete(k),setItem:(k,v)=>storage.set(k,v)}});
vm.runInContext(part("  const casinoTutorialSteps","  function finishCasinoEntry"),ctx);
ctx.resetCasinoTutorial();
assert.equal(storage.size,2);
unlocked=true;
ctx.resetCasinoTutorial();
assert.equal(ctx.casinoEnteredThisLoad,false);
assert.deepEqual([...storage],[["profile",original]]);
ctx.maybeShowCasinoTutorial();
assert.equal($("casino-tutorial").hidden,false);
$("casino-tutorial-next").click();
ctx.resetCasinoTutorial();
ctx.maybeShowCasinoTutorial();
assert.match($("casino-tutorial-progress").textContent,/^1 \//);
$("casino-tutorial-skip").click();
ctx.maybeShowCasinoTutorial();
assert.equal($("casino-tutorial").hidden,true);
assert.equal(JSON.stringify(S),original);
console.log("Verified active Quest navigation, tutorial isolation, reset and replay.");
