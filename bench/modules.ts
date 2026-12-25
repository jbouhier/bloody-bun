import {cases} from "./module-fixtures";
// Each case runs alone in a new process. Prime resolution before the timer.
import assert from "node:assert/strict";
import {cpus} from "node:os";
import {resolve} from "node:path";

const bins=[Bun.which("bun")!,resolve(process.argv[2]),resolve("bbun")];
const versions=bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim());
const runs=100,warmups=5,iterations=128;
const orders=[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]];
const results=[];
for(const [name,file,load,read] of cases){
  const code=`
    const path="./bench/fixtures/${file}";
    const first=${load};
    const m=first;
    if(${read}!==42)throw Error("incorrect exports");
    let same=0;
    const start=Bun.nanoseconds();
    for(let i=0;i<${iterations};i++){
      const current=${load};
      same+=current===first;
    }
    const elapsed=Bun.nanoseconds()-start;
    if(same!==${iterations})throw Error("module identity");
    console.log(elapsed/${iterations});
  `;
  const samples=bins.map(()=>[] as number[]);
  for(let i=-warmups;i<runs;i++){
    for(const j of orders[(i+6)%6]){
      const p=Bun.spawnSync([bins[j],"-e",code]);
      assert.equal(p.exitCode,0,p.stderr.toString());
      const ns=Number(p.stdout.toString());
      assert.ok(Number.isFinite(ns)&&ns>0);
      if(i>=0)samples[j].push(ns);
    }
  }
  results.push({name,file,samples});
  console.log(name,...samples.map(a=>{
    const sorted=a.toSorted((x,y)=>x-y);
    return ((sorted[49]+sorted[50])/2).toFixed(1)
  }));
}
await Bun.write(process.argv[3]??"site/public/modules.json",JSON.stringify({
  date:new Date().toISOString(),cpu:cpus()[0].model,versions,unit:"ns per request",
  order:["Bun","bbun baseline","bbun candidate"],iterations,runs,warmups,results
},null,2)+"\n");
