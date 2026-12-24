import os from "node:os";
import assert from "node:assert/strict";

const binaries = [Bun.which("bun")!, "./bun-blood"];
const cases: string[][] = [
  ["Startup", "console.log(42)"],
  ["HTML escaping", 'console.log(Bun.escapeHTML("<a href=\'x\'>&🙂</a>".repeat(25000)).length)'],
  ["JSON round trip", 'const data=Array.from({length:25000},(_,id)=>({id,name:"blood"}));console.log(JSON.parse(JSON.stringify(data)).at(-1).id)'],
  ["Numeric sort", "console.log(Array.from({length:50000},(_,i)=>i*7919%50000).sort((a,b)=>a-b)[32123])"],
  ["Regular expressions", 'console.log("bun-42 blood-13 ".repeat(50000).match(/[a-z]+-[0-9]+/g).length)'],
  ["Map lookups", 'const m=new Map;for(let i=0;i<100000;i++)m.set(i,i*i);let sum=0;for(let i=0;i<m.size;i++)sum+=m.get(i);console.log(sum)'],
  ["ES modules", await Bun.file("bench/fixtures/esm.mjs").text(), "bench/fixtures/esm.mjs"],
  ["TypeScript", await Bun.file("bench/fixtures/typescript.ts").text(), "bench/fixtures/typescript.ts"],
];
function command(argv: string[]) {
  const start = performance.now();
  const p = Bun.spawnSync(argv, {stdout:"pipe",stderr:"pipe"});
  const ms = performance.now()-start;
  assert.equal(p.exitCode, 0, p.stderr.toString());
  return {ms, output:p.stdout.toString()};
}
const runs = 100, warmups = 5;
const results = cases.map(([name,code,file])=>{
  const samples: number[][] = [[],[]];
  let expected: string | undefined;
  for(let i=-warmups;i<runs;i++){
    for(const j of i%2 ? [1,0] : [0,1]){
      const {ms,output} = command([binaries[j],...(file?[file]:["-e",code])]);
      expected ??= output;
      assert.ok(output.trim());
      assert.equal(output,expected,name);
      if(i>=0) samples[j].push(ms);
    }
  }
  console.log(name, samples.map(a=>{const sorted=a.toSorted((x,y)=>x-y); return ((sorted[49]+sorted[50])/2).toFixed(2)}));
  return {name,code,file,expected,samples};
});
await Bun.write("site/public/results.json", JSON.stringify({
  date:new Date().toISOString(), cpu:os.cpus()[0].model, os:os.release(), arch:os.arch(),
  versions:binaries.map(bin=>command([bin,"--version"]).output.trim()),
  blood:command(["blood","--version"]).output.trim(), runs,warmups,results
},null,2)+"\n");
