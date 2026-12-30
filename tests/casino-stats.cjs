const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const Q=require("../quest-loop.js"), G=require("../chapter-gold.js");
const page=fs.readFileSync(require.resolve("../index.html"),"utf8");
const part=(a,b)=>page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)));
const oldId="keno-"+crypto.randomUUID();
let raw=JSON.stringify({journal:{[crypto.randomUUID()]:500,"round:old":-20,["round:"+oldId]:9.6}});
const S={estimates:{}};
const ctx=vm.createContext({
  S,QuestLoop:Q,ChapterGold:G,STORE_KEY:"core",storedCore:raw,games:[],NAMES:{},byKey:{},
  sagaStore:{getItem:k=>k==="core"?raw:null,setItem:(k,v)=>raw=v},
  cleanSpinPools:()=>[],cleanPackData:()=>({}),mergePackData:()=>({}),keyOf:String,
  rolling:false,privateSave:null,renderCasinoBalance(){},renderChallenge(){},
  familiar:null,sagaDemo:true,raManual:{},raNoSet:{},raSkip:{},controllerControlsEnabled:true,
  sgdbBridgeSyncValue:null,raxNorm:()=>({map:{},noset:{},skip:{}})
});
vm.runInContext(
  part("  function persistCore()","  function scope()")+
  part("  function questBalance()","  function questTimer(")+
  part("  function preferences(","  function syState(")+
  part("  function mergeSet(","  function raxApply(")+
  part("  function backupObject()","  function backupText()"),ctx);
const read=()=>Q.casinoStats(S).total;
ctx.restore();
assert.equal(ctx.questBalance(),489.6);
assert.deepEqual(read(),{wagered:0,rounds:0,net:0,best:0,wins:0,losses:0,ties:0});
assert(ctx.settleCasinoRound("push",10,10,"blackjack"));
assert(!ctx.settleCasinoRound("push",10,10,"blackjack"));
assert(ctx.settleCasinoRound("fold",22,10,"poker",12));
for (let i=0;i<10;i++) assert(ctx.settleCasinoRound("keno-"+crypto.randomUUID(),10,10.1,"keno"));
const expected={rounds:12,wagered:122,net:-11,best:0.1,wins:10,losses:1,ties:1};
assert.deepEqual(read(),expected);
assert.equal(ctx.questBalance(),478.6);
S.wagers={};
ctx.restore();
assert.deepEqual(read(),expected);
const base=JSON.parse(JSON.stringify(ctx.backupObject()));
assert.deepEqual(Q.casinoStats(ctx.syNorm(base)).total,expected);
const left=structuredClone(base), right=structuredClone(base);
left.journal["round:a"]=15;
left.wagers["round:a"]=["blackjack",10];
right.journal["round:b"]=-5;
right.wagers["round:b"]=["poker",5];
const both=ctx.merge3(base,left,right);
const totals=Q.casinoStats(both).total;
assert.deepEqual(totals,{rounds:14,wagered:137,net:-1,best:15,wins:11,losses:2,ties:1});
assert.deepEqual(Q.casinoStats(ctx.merge3(base,both,right)).total,totals);
assert.deepEqual(Q.cleanWagers({"round:lost":["poker",1],"round:missing":["keno",10],
  "round:bad":["other",10],"round:fraction":["poker",1.1],quest:["poker",10]},
  {"round:lost":-10,"round:bad":1,"round:fraction":0,quest:3}),{});
console.log("Lifetime stats start fresh, survive saves and merge settled rounds once.");
