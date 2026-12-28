const assert = require("node:assert/strict");
const { pose, mount } = require("../blackjack-dealer.js");

const idle = pose(0, 0, 0, "", 0, 10);
assert.equal(idle.eyes[0], 0);
assert.equal(pose(2.42, 0, 0, "", 0, 10).eyes[0], 1);
assert.equal(pose(0, 0, 0, "pet", .73, 10).eyes[0], 1);
assert.ok(pose(0, 0, 0, "win", .28, 10).head[3] < 0);
assert.ok(pose(0, 0, 0, "loss", .45, 10).head[3] > 0);
assert.ok(pose(0, 0, 0, "push", .63, 10).head[2] < 0);
assert.ok(pose(0, 0, 0, "", 0, .38).eyes[2] > idle.eyes[2]);
assert.ok(pose(0, -1, 0, "", 0, 10).head[0] < idle.head[0]);

for (const key of ["hello", "pet", "win", "loss", "push"]) {
  for (let i = 0; i < 720; i++) {
    const t = i / 60;
    const p = pose(t, Math.cos(t), Math.sin(t), key, t, t);
    assert.ok(Object.values(p).flat().every(Number.isFinite));
    assert.ok(p.eyes[0] >= 0 && p.eyes[0] <= 1);
  }
  assert.deepEqual(pose(0, 0, 0, key, 2, 10), idle);
}

// No WebGL startup for hidden tables or users who prefer reduced motion.
let observe, onMotion, onVisibility, loads = 0;
const image = { decode() { loads++; return new Promise(() => {}); } };
const pet = { hidden:true };
const seat = {
  querySelector: key => key === "img" ? image : pet,
  classList: { remove() {} }
};
global.document = {
  hidden:false, createElement: () => ({setAttribute(){}, addEventListener(){}}),
  addEventListener: (_,fn) => { onVisibility = fn; }
};
global.IntersectionObserver = class {
  constructor(fn) { observe = isIntersecting => fn([{ isIntersecting }]); }
  observe() {}
};
global.cancelAnimationFrame = () => {};
const reduced = { matches:true, addEventListener: (_,fn) => { onMotion = fn; } };
const cat = mount({querySelector: () => seat, addEventListener(){}}, reduced);
observe(true);
cat.play("hello");
assert.equal(loads, 0);
observe(false);
reduced.matches = false;
onMotion();
assert.equal(loads, 0);
document.hidden = true;
observe(true);
assert.equal(loads, 0);
document.hidden = false;
onVisibility();
assert.equal(loads, 1);
onVisibility();
assert.equal(loads, 1);
