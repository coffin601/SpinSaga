// Run with node tools/audit-blackjack.cjs [rounds]. Uses the game's real
// shuffle and no user save. Standing on every opener isolates dealer draws.
const assert = require("node:assert/strict");
const B = require("../blackjack.js");
const rounds = Number(process.argv[2] ?? 100000);
assert(Number.isSafeInteger(rounds) && rounds >= 10000, "Use at least 10,000 rounds");
const value = card => Math.min(10, 1 + card % 13);
const natural = (a,b) => value(a) + value(b) === 11 && (value(a) === 1 || value(b) === 1);
const bj = 2*24*96/(312*311);

// Independent enumeration over the ten possible card values, standing on
// soft 17. The dealer's marginal draw order skips the two player cards.
function bustProbability(removedNatural) {
  const left = [0,...Array(9).fill(24),96];
  if (removedNatural) { left[1]--; left[10]--; }
  function visit(hard, ace, remaining) {
    if (hard > 21) return 1;
    if (hard >= 17 || (ace && hard >= 7 && hard <= 11)) return 0;
    let p = 0;
    for (let v=1; v<=10; v++) {
      const n = left[v]--;
      p += n / remaining * visit(hard+v, ace || v===1, remaining-1);
      left[v]++;
    }
    return p;
  }
  return visit(0,false,removedNatural ? 310 : 312);
}
// A player natural ends the round before dealer draws.
const bust = bustProbability(false) - bj*bustProbability(true);
const positions = Array.from({length:5},()=>new Uint32Array(52));
const copies = new Uint8Array(52);
const stats = new Map();
function count(name, event, expected) {
  if (!stats.has(name)) stats.set(name,{n:0,hits:0,expected});
  const s = stats.get(name);
  s.n++;
  if (event) s.hits++;
}

let previous;
for (let i=0; i<rounds; i++) {
  const bet = i%2 ? 100 : 2, funds = i%4 < 2 ? bet : 10000;
  const r = B.deal(bet,funds);
  const shoe = r.record.shoe;
  assert.equal(shoe.length,312);
  copies.fill(0);
  for (const c of shoe) {
    if (!Number.isInteger(c) || c<0 || c>=52 || ++copies[c]>6) assert.fail("Invalid six-deck shoe");
  }
  for (let pos=0; pos<positions.length; pos++) positions[pos][shoe[pos]]++;
  const [a,up,b,hole] = shoe;
  assert.deepEqual(r.hands[0].cards,[a,b]);
  assert.deepEqual(r.dealer,[up,hole]);
  const player = natural(a,b), dealer = natural(up,hole);
  assert.equal(r.over,player || dealer);
  if (r.over) assert.equal(r.net,player ? (dealer ? 0 : 1.5*bet) : -bet);
  count("Player blackjack",player,bj);
  count("Dealer blackjack",dealer,bj);
  count("Both blackjack",player && dealer,bj*2*23*95/(310*309));
  count("Player equal values",value(a)===value(b),(96*95+216*23)/(312*311));
  count("Dealer shows ace",value(up)===1,24/312);
  count("Dealer shows ten value",value(up)===10,96/312);
  if (value(up)===1) count("Ten under ace",value(hole)===10,96/311);
  if (value(up)===10) count("Ace under ten",value(hole)===1,24/311);
  count("Player blackjack at "+bet+" Gold",player,bj);
  count("Player blackjack with "+(funds===bet?"exact funds":"extra funds"),player,bj);
  if (previous) count("Player blackjack after "+previous,player,bj);
  const end = r.over ? r : B.advance(r,"stand",funds);
  assert(end.over);
  assert.deepEqual(end.dealer.slice(2),shoe.slice(4,end.dealer.length+2));
  const hard = end.dealer.reduce((sum,c)=>sum+value(c),0);
  count("Dealer bust on stand (all deals)",hard>21,bust);
  previous = end.net>0 ? "win" : end.net<0 ? "loss" : "push";
}

console.log(rounds+" complete six-deck shoes verified");
const pct = p => (100*p).toFixed(4)+"%";
const failures = [];
// Wide limits for many simultaneous checks. The deterministic tests cover
// draw order and rejection boundaries even when a sample cannot detect bias.
function check(name,{n,hits,expected:p}) {
  const z = (hits-n*p)/Math.sqrt(n*p*(1-p));
  if (Math.abs(z)>6) failures.push(name);
  return z;
}
console.log("Event                              Observed    Expected      Hits / Trials");
for (const [name,s] of stats) {
  check(name,s);
  console.log(name.padEnd(38),pct(s.hits/s.n).padStart(8),pct(s.expected).padStart(10),s.hits+"/"+s.n);
}
let maxZ = 0;
positions.forEach((row,pos)=>row.forEach((hits,card)=>{
  const z = check("position "+pos+", card "+card,{hits,n:rounds,expected:1/52});
  maxZ = Math.max(maxZ,Math.abs(z));
}));
console.log("Largest absolute z-score for 52 cards across first five positions:",maxZ.toFixed(2));
assert.deepEqual(failures,[],"Unusual frequencies: "+failures.join(", "));
