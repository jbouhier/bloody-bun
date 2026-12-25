// Change one part of the caller at a time. Each cell uses a fresh process.
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {cpus} from "node:os";
import {fixtures} from "./html-fixtures";
const {chunk,escaped,iterations}=fixtures.find(f=>f.name==="short markup")!;
const bins=[Bun.which("bun")!,resolve(process.argv[2]),"./bbun"];
const orders=[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]];
const versions=bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim());
const runs=100,warmups=5;
const cases=[];
for(const call of ["Bun.escapeHTML","namespace.escapeHTML","wrapper.escapeHTML","write"]){
 for(const capture of [false,true])for(const fixed of [false,true]){
  if((call==="namespace.escapeHTML"||call==="wrapper.escapeHTML")&&(capture||fixed))continue;
  const args=[...(capture?[]:["x"]),...(fixed?[]:["n"])].join(",");

  const script=`
    const namespace=Bun,write=Bun.escapeHTML,wrapper={escapeHTML:write};
    const x=${JSON.stringify(chunk)},n=${iterations};
    if(${call}(x)!==${JSON.stringify(escaped)})throw Error("output");
    function batch(${args}){
      let sum=0;
      for(let j=0;j<${fixed?iterations:"n"};j++){
        const y=${call}(x);
        sum+=y.length+y.charCodeAt(j%y.length);
      }
      return sum;
    }
    const check=batch(${args}),start=Bun.nanoseconds(),total=batch(${args}),elapsed=Bun.nanoseconds()-start;
    if(total!==check)throw Error("batch");
    console.log(elapsed/n);`;
  cases.push({call,capture,fixed,script,samples:bins.map(()=>[] as number[])});
 }
}
for(let i=-warmups;i<runs;i++){
  for(let j=0;j<cases.length;j++){
    const {script,samples}=cases[(j+i+cases.length)%cases.length];
    for(const k of orders[(i+6)%6]){
      const p=Bun.spawnSync([bins[k],"-e",script]);
      assert.equal(p.exitCode,0,p.stderr.toString());
      const ns=Number(p.stdout.toString());
      assert.ok(Number.isFinite(ns)&&ns>0);
      if(i>=0)samples[k].push(ns);
    }
  }
}
for(const r of cases)console.log(r.call,r.capture,r.fixed,...r.samples.map(a=>{
  const b=a.toSorted((x,y)=>x-y);
  return ((b[49]+b[50])/2).toFixed(1);
}));
await Bun.write(process.argv[3]??"bench/results/markup-call.json",JSON.stringify({
  date:new Date().toISOString(),cpu:cpus()[0].model,versions,runs,warmups,iterations,
  unit:"ns per call",order:["Bun","bbun baseline","bbun candidate"],results:cases
},null,2)+"\n");
