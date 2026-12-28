const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const html = read("index.html");
const worker = read("sw.js");
const css = read("interface.css");

// A first visit and the installed app must use the same stylesheet and artwork.
const link = html.match(/<link rel="stylesheet" href="(interface\.css\?v=\d+)">/);
assert.ok(link && link.index < html.indexOf("<title>"), "load layout before first paint");
assert.ok(worker.includes('"' + link[1] + '"'), "precache the current layout");
for (const [, src] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
  assert.ok(fs.statSync(path.join(__dirname, "..", src)).size, src);
  assert.ok(worker.includes(src), "precache " + src);
}

// The layout layer consumes the existing theme. Keep new palettes and typefaces out.
assert.doesNotMatch(css, /(?:^|[;{])\s*--[\w-]+\s*:|@font-face|#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/im);
for (const [, value] of css.matchAll(/\bfont(?:-family)?:([^;}]+)/g)) {
  assert.match(value, /var\(--(?:body-font|display)\)|inherit/, value);
}
assert.match(css, /:focus-visible/);
const sections = [...html.matchAll(/<section class="view" data-view="([^"]+)" id="view-\1" aria-labelledby="([^"]+)"/g)];
assert.deepEqual(sections.map(m => m[1]), ["spin", "challenge", "casino", "achievements", "games", "more"]);
for (const [, name, heading] of sections) {
  assert.ok(html.includes('id="' + heading + '"'), name + " needs a labeled heading");
  assert.ok(html.includes('data-go="' + name + '"'), name + " needs a navigation target");
}
console.log("Interface, theme and offline assets passed");
