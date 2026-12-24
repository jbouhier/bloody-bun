// Generate both README tables from the same samples Astro consumes.
import assert from "node:assert/strict";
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
const file="README.md",current=await Bun.file(file).text();
const start=current.indexOf("## Benchmarks\n");
const end=current.indexOf("Both CLIs used a local HTTP registry",start);
assert.ok(start>0&&end>start);
const next=current.slice(0,start)+`## Benchmarks

bbun ${bbun} recorded lower median times than Bun ${bun} in **${r.count} runtime tests** and **${p.count} package tests** on an ${runtime.cpu}. Each row covers 100 runs per CLI with alternating execution order.

${r.table}

Each runtime sample starts a fresh process and checks stdout. Times include startup, execution and exit. bbun uses the system JavaScriptCore with JIT and its small VM profile. These short scripts measure CLI latency. Long-running applications may behave differently.

${p.table}

`+current.slice(end);
if(process.argv.includes("--check"))assert.ok(current===next,"Run bun bench/report.ts to refresh README benchmarks");
else if(next!==current)await Bun.write(file,next);
console.log("Lower median times:",r.count,"runtime,",p.count,"package");
