// Generate README tables from the same samples Astro consumes.
import assert from "node:assert/strict";
import html from "../site/public/escape-isolated.json";
import standard from "../site/public/escape.json";
import boundary from "../site/public/escape-boundary.json";
import reverse from "../site/public/escape-reverse.json";
import bundles from "../site/public/bundles.json";
import modules from "../site/public/modules.json";
import runtime from "../site/public/results.json";
import packages from "../site/public/packages.json";

const labels: Record<string,string>={
  install:"Install, empty cache",locked:"Restore from lock and cache",
  add:"Add",remove:"Remove",update:"Update"
};
assert.deepEqual(runtime.versions,packages.versions);
assert.equal(runtime.cpu,packages.cpu);
assert.equal(runtime.runs,100);
assert.equal(packages.runs,100);
const [bun,bbun]=runtime.versions;
function median(samples:number[]){
  assert.equal(samples.length,100);
  assert.ok(samples.every(v=>Number.isFinite(v)&&v>0));
  const a=samples.toSorted((x,y)=>x-y);
  return (a[49]+a[50])/2;
}
function summarize(rows:{samples:number[][],name?:string,cmd?:string}[],title:string){
  let wins=0;
  const table=[`| ${title} | bbun ${bbun} | Bun ${bun} | Time saved |`,"| --- | ---: | ---: | ---: |"];
  for(const row of rows){
    const name=row.name??labels[row.cmd!];
    assert.ok(name);
    assert.equal(row.samples.length,2);
    const [base,port]=row.samples.map(median);
    if(port<base)wins++;
    const cell=(v:number)=>v===Math.min(base,port)?`**${v.toFixed(2)} ms**`:`${v.toFixed(2)} ms`;
    table.push(`| ${name} | ${cell(port)} | ${cell(base)} | ${((1-port/base)*100).toFixed(1)}% |`);
  }
  return {count:`${wins} of ${rows.length}`,table:table.join("\n")};
}
const r=summarize(runtime.results,"Runtime"),p=summarize(packages.results,"Package operation");
assert.equal(html.runs,100);
assert.equal(html.cpu,runtime.cpu);
assert.equal(html.versions[0],bun);
assert.equal(html.versions[2],bbun);
const counts=[html,standard,reverse].map(source=>{
  assert.deepEqual(source.versions,html.versions);
  assert.equal(source.cpu,html.cpu);
  assert.equal(source.runs,100);
  assert.deepEqual(source.results.map(r=>r.name).sort(),html.results.map(r=>r.name).sort());
  return source.results.filter(row=>{
    assert.equal(row.samples.length,3);
    const [bun,,candidate]=row.samples.map(median);
    return candidate<bun;
  }).length;
});
for(const source of [modules,bundles,boundary]){
  assert.deepEqual(source.versions,html.versions);
  assert.equal(source.cpu,runtime.cpu);
  assert.equal(source.runs,100);
}
function comparisonTable(rows:{name:string,samples:number[][]}[],precision=1){
  return rows.map(row=>{
    assert.equal(row.samples.length,3);
    const values=row.samples.map(median);
    const cells=values.map(n=>n===Math.min(...values)?`**${n.toFixed(precision)}**`:n.toFixed(precision));
    return `| ${row.name} | ${cells.join(" | ")} |`;
  }).join("\n");
}
assert.equal(boundary.results.length,14);
for(const row of boundary.results){
  assert.equal(row.samples.length,3);
  row.samples.forEach(median);
}
const plain=html.results.filter(r=>r.name==="Latin-1 plain"||r.name==="UTF-16 plain");
assert.equal(plain.length,2);
const changes=plain.map(row=>{
  const [,previous,current]=row.samples.map(median);
  const change=100*(current/previous-1);
  return Math.abs(change).toFixed(1)+"% "+(change>0?"longer":"less time")+" for "+row.name.split(" ")[0];
});
const file="README.md",current=await Bun.file(file).text();
const start=current.indexOf("## Benchmarks\n");
const end=current.indexOf("## Inside the runtime",start);
assert.ok(start>0&&end>start);
const next=current.slice(0,start)+`## Benchmarks

bbun ${bbun} recorded lower median times than Bun ${bun} in **${r.count} runtime tests** and **${p.count} package tests** on an ${runtime.cpu}. Each row covers 100 runs per CLI with alternating execution order.

${r.table}

Each runtime sample starts a fresh process and checks stdout. Times include startup, execution and exit. bbun uses the system JavaScriptCore with JIT and its small VM profile. These short scripts measure CLI latency. Long-running applications may behave differently.

${p.table}

Both CLIs used a local HTTP registry with one direct package and one transitive dependency. The harness verified versions or removal after each command. Public npm uses HTTPS and has different network costs. These runs used [default write settings](docs/runtime.md).

[Package data](site/public/packages.json) · [Package runner](bench/packages.ts) · [Runtime data](site/public/results.json) · [Runtime runner](bench/run.ts) · [Methodology](docs/benchmarks.md)

### Single-file builds

Median milliseconds per build over 100 trials. Timings include startup and writing a new output file. Each build bundles 33 or 34 TypeScript files. Every output ran on Bun and both bbun versions produced byte-identical bundles.

| Graph | Bun ${bun} | bbun ${bundles.versions[1]} | bbun ${bbun} |
| --- | ---: | ---: | ---: |
${comparisonTable(bundles.results,2)}

[Parser counts](docs/performance.md#reusing-the-first-syntax-tree) · [Raw samples](site/public/bundles.json) · [Runner](bench/bundles.ts)

### Repeated module loads

Median nanoseconds per request over 100 trials. Each trial loads a module once, then times ${modules.iterations} requests from the same parent and checks object identity. Dynamic import includes awaiting the promise. These numbers exclude startup and the initial load.

| Module | Bun ${bun} | bbun ${modules.versions[1]} | bbun ${bbun} |
| --- | ---: | ---: | ---: |
${comparisonTable(modules.results)}

[Resolution cache](docs/performance.md#repeated-module-loads) · [Raw samples](site/public/modules.json) · [Runner](bench/modules.ts)

### Warm HTML escaping

Median nanoseconds per call across 100 trials. Each input runs in a separate process with one warm batch before timing. Lower is faster. Startup is excluded.

bbun led on **${counts[0]} of ${html.results.length} isolated inputs**. When all inputs shared a process it led on ${counts[1]} in the [original order](site/public/escape.json) and ${counts[2]} in [reverse order](site/public/escape-reverse.json). See the [five-case analysis and order effects](docs/html-profile.md).

| Input | Bun ${bun} | bbun ${html.versions[1]} | bbun ${bbun} |
| --- | ---: | ---: | ---: |
${comparisonTable(html.results)}

Compared with bbun ${html.versions[1]}, [long plain scans](docs/html-profile.md#long-plain-scans-in-069) took ${changes.join(" and ")}. [All 14 short-string cases](site/public/escape-boundary.json)

[Optimization notes](docs/performance.md) · [Isolated samples](site/public/escape-isolated.json) · [Runner](bench/escape.ts)

`+current.slice(end);
if(process.argv.includes("--check"))assert.ok(current===next,"Run bun bench/report.ts to refresh README benchmarks");
else if(next!==current)await Bun.write(file,next);
console.log("Lower median times:",r.count,"runtime,",p.count,"package");
