const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Q=require('../quest-loop.js');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+a.length));
const c={i:0,quest:Q.create({title:'Super Mario World',platform:'snes'},'SNES')};
const fixture={
  QuestLoop:Q,S:{challenge:c,log:[],journal:{}},games:[{title:'Super Mario World',platform:'snes',i:0}],
  rows:[['Super Mario World']],keyOf:()=>c.quest.game,RA:{u:'tester'},RA_CONSOLE:{snes:3},RA_KEY:'demo',
  raLinked:()=>true,raSupported:()=>true,raManual:{},raSkip:{},raMem:{},raLists:{},raNoSet:{},
  sagaStore:{getItem:()=>null,setItem:()=>{}},sagaDemo:false,ALIAS:{},ROMAN:{ii:2},
  norm:s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),familiar:null,
  raConnectionMessage:()=> 'Failed',renderChallenge(){},renderRA(){},rolling:null,
  questBalance:()=>100000,privateSave:null,logEdit:null,logPage:0,chF:{},renderCard(){},refresh(){},
  renderChallengeSwitch(){},$:()=>({}),toast(){},goldLabel:String,outcomeLabel:()=>'',persistCore:()=>true
};
vm.createContext(fixture);
vm.runInContext([
  source('  function rkey(s)','  function raRequest('),
  source('  const raPending','  // Multiplayer-only'),
  source('  function questGate(c)','  function questGateHTML'),
  source('  function settleBlind(status)','  function logTime(')
].join('\n'),fixture);
const gate=()=>fixture.questGate(c);
const verified=()=>gate().allowed;
const restore=()=>{fixture.S.challenge=c;fixture.S.log=[];fixture.S.journal={};};
const row={Title:'Super Mario World',ID:42,NumAchievements:2,ConsoleID:3};
const unlocks={ID:42,Title:row.Title,ConsoleID:3,NumAchievements:2,Achievements:{
  1:{ID:1,DateEarned:'2026-01-01'},2:{ID:2}
}};
let response=unlocks, calls=0;
fixture.raGet=async name=>{
  if(name.includes('GameList')) {
    calls++;
    return [row,{...row,Title:'~Hack~ Super Mario World',ID:5,NumAchievements:40},
      {...row,Title:'Super Mario World [Subset - bonus]',ID:7,NumAchievements:12},
      {...row,Title:'Game without a set',ID:6,NumAchievements:0}];
  }
  if(response instanceof Error)throw response;
  return response;
};
const sync=async()=>{
  fixture.raLoad(fixture.games[0],true);
  assert(!verified());
  await new Promise(resolve=>setImmediate(resolve));
};
(async()=>{
  assert.throws(()=>Q.setIndex([],3,String));
  assert.throws(()=>Q.setIndex([{...row,ConsoleID:7}],3,String));
  assert.equal(Q.mastery({supported:false}).allowed,true);
  assert.equal(Q.mastery({supported:true,linked:false}).allowed,false);
  assert.equal(Q.mastery({supported:true,linked:true,state:{s:'none'}}).allowed,false);
  fixture.raNoSet[c.quest.game]=1;
  fixture.raManual[c.quest.game]=6;
  await sync();
  assert.equal(gate().id,42);
  assert.equal(gate().earned,1);
  assert(!verified());
  fixture.settleBlind('done');
  assert.equal(fixture.S.challenge,c);
  assert.equal(Object.keys(fixture.S.journal).length,0);
  fixture.settleBlind('released');
  assert.equal(fixture.S.journal[c.quest.id],-c.quest.price);
  restore();
  fixture.raSkip[42]=[2];assert(verified());
  fixture.raSkip[42]=[1,2];assert(!verified());
  fixture.raSkip={};fixture.raManual={};fixture.raNoSet={};
  response=new Error('offline');await sync();assert.equal(gate().mode,'error');
  response={...unlocks,NumAchievements:3};await sync();assert(!verified());
  response={...unlocks,ConsoleID:7};await sync();assert(!verified());
  response={...unlocks,ID:100};await sync();assert(!verified());
  response=unlocks;
  unlocks.Achievements[2].DateEarnedHardcore='2026-01-02';
  await sync();assert(verified());
  fixture.raLinked=()=>false;assert(!verified());
  fixture.raLinked=()=>true;
  fixture.settleBlind('done');fixture.settleBlind('done');
  assert.equal(fixture.S.log.length,1);
  assert.equal(fixture.S.journal[c.quest.id],c.quest.payout);
  restore();
  fixture.games[0].title='Game without a set';
  await sync();assert.equal(gate().mode,'manual');assert(verified());
  fixture.games[0].title='Alternate name';
  await sync();assert.equal(gate().mode,'unknown');assert(!verified());
  assert.equal(calls,1);
  console.log('Passed set detection, account, sync, mixed unlocks, missing sets, buyout and settlement checks.');
})().catch(error=>{console.error(error);process.exitCode=1;});
