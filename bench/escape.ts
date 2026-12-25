// Keep VM startup outside the timer. Each trial uses fresh processes and
// rotates execution order. Verify exact output before timing a batch.
import {fixtures as all,boundaryFixtures} from "./html-fixtures";
import assert from "node:assert/strict";
import {cpus} from "node:os";
import {resolve} from "node:path";

const bins=[Bun.which("bun")!,resolve(process.argv[2]),resolve("bbun")];

const runs=100,warmups=5;
const versions=bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim());
const orders=[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]];
function measure(fixtures:{name:string,chunk:string,repeats:number,iterations:number,escaped:string}[],warm?:number){
  const script=`
const fixtures=${JSON.stringify(fixtures)};
const results=[];
function batch(x,n){
  let total=0;
  for(let i=0;i<n;i++){
    const y=Bun.escapeHTML(x);
    total+=y.length+y.charCodeAt(i%y.length);
  }
  return total;
}
for(const {name,chunk,repeats,iterations,escaped} of fixtures){
  const x=chunk.repeat(repeats),want=escaped.repeat(repeats);
  if(Bun.escapeHTML(x)!==want)throw Error(name);
  const expected=batch(x,iterations);
${warm?`  for(let k=1;k<${warm};k++)if(batch(x,iterations)!==expected)throw Error(name);\n`:""}  const t=Bun.nanoseconds();
  const sum=batch(x,iterations);
  const elapsed=Bun.nanoseconds()-t;
  if(sum!==expected)throw Error(name);
  results.push(elapsed/iterations);
}
console.log(JSON.stringify(results));`;
  const results=fixtures.map(({name,chunk,repeats,iterations})=>({name,units:chunk.length*repeats,iterations,samples:bins.map(()=>[] as number[])}));
  for(let i=-warmups;i<runs;i++){
    for(const j of orders[(i+6)%6]){
      const p=Bun.spawnSync([bins[j],"-e",script]);
      assert.equal(p.exitCode,0,p.stderr.toString());
      const values=JSON.parse(p.stdout.toString());
      assert.equal(values.length,results.length);
      values.forEach((v:number,k:number)=>{
        assert.ok(Number.isFinite(v)&&v>0);
        if(i>=0)results[k].samples[j].push(v);
      });
    }
  }
  for(const r of results){
    console.log(r.name,...r.samples.map(a=>{const s=a.toSorted((a,b)=>a-b);return ((s[49]+s[50])/2).toFixed(1)}));
  }
  return results;
}
if(process.argv[3]==="--filter"){
  // 16K code units keep the inline test script below the OS argument limit.
  // Move a single non-entity through all four vectors and across groups.
  const size=16384;
  const results=[];
  for(const unit of ["a","東"]){
    const label=unit==="a"?"ASCII":"Wide";
    for(const [name,pos,mark,stride=size] of [
      ["clean",-1,""],["digit 0",0,"7"],["digit 16",16,"7"],
      ["digit 32",32,"7"],["digit 48",48,"7"],["digit 64",64,"7"],
      ["equals halfway",size/2,"="],["digit last",size-1,"7"],
      ["digit every 64",0,"7",64],["digit every 256",0,"7",256]
    ] as const){
      const repeats=size/stride;
      const chunk=pos<0?unit.repeat(size):unit.repeat(pos)+mark+unit.repeat(stride-pos-1);
      assert.equal(chunk.length*repeats,size);
      results.push(...measure([{name:label+" "+name,chunk,repeats,iterations:96,escaped:chunk}]));
    }
  }
  await Bun.write(process.argv[4]??"bench/results/escape-filter.json",JSON.stringify({
    date:new Date().toISOString(),cpu:cpus()[0].model,versions,runs,warmups,unit:"ns per call",
    order:["Bun","bbun baseline","bbun candidate"],results
  },null,2)+"\n");
} else if(process.argv[3]==="--plain"){
  const plain=all.filter(f=>f.name.endsWith(" plain") && f.repeats>1);
  const trials=[24,256].map(iterations=>({
    iterations,results:plain.flatMap(f=>measure([{...f,iterations}]))
  }));
  await Bun.write("bench/results/escape-plain.json",JSON.stringify({
    date:new Date().toISOString(),cpu:cpus()[0].model,versions,runs,warmups,unit:"ns per call",
    order:["Bun","bbun baseline","bbun candidate"],trials
  },null,2)+"\n");
} else if(process.argv[3]==="--boundary"){
  const results=boundaryFixtures.flatMap(f=>measure([f]));
  await Bun.write("site/public/escape-boundary.json",JSON.stringify({
    date:new Date().toISOString(),cpu:cpus()[0].model,versions,runs,warmups,unit:"ns per call",
    order:["Bun","bbun baseline","bbun candidate"],results
  },null,2)+"\n");
} else if(process.argv[3]==="--warmup"){
  const markup=all.find(f=>f.name==="short markup")!;
  const trials=[1,4,16].map(warm=>({warm,results:measure([markup],warm)}));
  await Bun.write("bench/results/markup-warmup.json",JSON.stringify({
    cpu:cpus()[0].model,versions,runs,warmups,unit:"ns per call",trials
  },null,2)+"\n");
} else for(const mode of ["standard","reverse","isolated"]){
  console.log(mode);
  const results=mode==="isolated"?all.flatMap(f=>measure([f])):measure(mode==="reverse"?all.toReversed():all);
  const suffix=mode==="standard"?"":"-"+mode;
  await Bun.write((process.argv[3]??"site/public/escape")+suffix+".json",JSON.stringify({
    date:new Date().toISOString(),cpu:cpus()[0].model,mode,versions,unit:"ns per call",
    order:["Bun","bbun baseline","bbun candidate"],runs,warmups,results
  },null,2)+"\n");
}
