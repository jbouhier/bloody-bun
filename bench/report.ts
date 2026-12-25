// Validate the site samples and refresh the README startup comparison.
import assert from "node:assert/strict";
import html from "../site/public/escape-isolated.json";
import standard from "../site/public/escape.json";
import boundary from "../site/public/escape-boundary.json";
import reverse from "../site/public/escape-reverse.json";
import bundles from "../site/public/bundles.json";
import modules from "../site/public/modules.json";
import runtime from "../site/public/results.json";
import packages from "../site/public/packages.json";

const [bun,bbun]=runtime.versions;
function median(samples:number[]){
  assert.equal(samples.length,100);
  assert.ok(samples.every(v=>Number.isFinite(v)&&v>0));
  const a=samples.toSorted((x,y)=>x-y);
  return (a[49]+a[50])/2;
}
for (const source of [runtime, packages, html, standard, reverse, modules, bundles, boundary]) {
  const width = source === runtime || source === packages ? 2 : 3;
  assert.deepEqual(source.versions, width === 2 ? runtime.versions : html.versions);
  assert.equal(source.cpu, runtime.cpu);
  assert.equal(source.runs, 100);
  for (const row of source.results) {
    assert.equal(row.samples.length, width);
    row.samples.forEach(median);
  }
}
assert.equal(html.versions[0], bun);
assert.equal(html.versions[2], bbun);
assert.equal(boundary.results.length, 14);
for (const source of [standard, reverse]) {
  assert.deepEqual(source.results.map(r => r.name).sort(), html.results.map(r => r.name).sort());
}
const startup = runtime.results.find(row => row.name === "Startup");
assert.ok(startup);
const [base, port] = startup.samples.map(samples => median(samples).toFixed(2));
const headline = `**${port} ms to start** with bbun ${bbun} vs ${base} ms with Bun ${bun}. Median of [${runtime.runs} runs on an ${runtime.cpu}](https://jbouhier.github.io/bloody-bun/results/methodology/).`;
const file = "README.md";
const current = await Bun.file(file).text();
const marker = /<!-- startup -->[\s\S]*?<!-- \/startup -->/;
assert.match(current, marker);
const next = current.replace(marker, `<!-- startup -->\n${headline}\n<!-- /startup -->`);
if (process.argv.includes("--check")) assert.ok(current === next, "Run bun bench/report.ts to refresh README startup time");
else if (next !== current) await Bun.write(file, next);
