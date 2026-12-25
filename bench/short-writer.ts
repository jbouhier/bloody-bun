// Compare a JS-only writer with the shipped Blood binding on short inputs.
// Run each variant in its own fresh process to keep JIT feedback separate.
import {fixtures,boundaryFixtures} from "./html-fixtures";
import assert from "node:assert/strict";
import {cpus} from "node:os";

const writer=`
const codeAt=Function.prototype.call.bind(String.prototype.charCodeAt);
function write(text) {
  let out="";
  for(let i=0;i<text.length;i++){
    switch(codeAt(text,i)){
      case 34: out+="&quot;"; break;
      case 38: out+="&amp;"; break;
      case 39: out+="&#x27;"; break;
      case 60: out+="&lt;"; break;
      case 62: out+="&gt;"; break;
      default: out+=text[i];
    }
  }
  return out;
}`;
const spans=`
const codeAt=Function.prototype.call.bind(String.prototype.charCodeAt);
const slice=Function.prototype.call.bind(String.prototype.slice);
function write(text) {
  let out="",start=0;
  for(let i=0;i<text.length;i++){
    let entity;
    switch(codeAt(text,i)){
      case 34: entity="&quot;"; break;
      case 38: entity="&amp;"; break;
      case 39: entity="&#x27;"; break;
      case 60: entity="&lt;"; break;
      case 62: entity="&gt;"; break;
      default: continue;
    }
    if(i>start)out+=slice(text,start,i);
    out+=entity;
    start=i+1;
  }
  return start<text.length?out+slice(text,start):out;
}`;
const bins=[Bun.which("bun")!,"./bbun","./bbun","./bbun"];
const versions=bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim());
const runs=100,warmups=5,results=[];
const orders=[[0,1,3,2],[1,2,0,3],[2,3,1,0],[3,0,2,1]];
for(const {name,chunk,iterations,escaped} of [fixtures[1],...boundaryFixtures.filter(f=>f.chunk!==f.escaped)]){
  const samples=bins.map(()=>[] as number[]);
  for(let i=-warmups;i<runs;i++){
    for(const k of orders[(i+8)%4]){
      const script=`
        ${k===3?spans:k===2?writer:"const write=Bun.escapeHTML;"}
        const x=${JSON.stringify(chunk)},expected=${JSON.stringify(escaped)};
        if(write(x)!==expected)throw Error("output");
        function batch(){
          let sum=0;
          for(let j=0;j<${iterations};j++){
            const y=write(x);
            sum+=y.length+y.charCodeAt(j%y.length);
          }
          return sum;
        }
        const check=batch(),start=Bun.nanoseconds(),total=batch(),elapsed=Bun.nanoseconds()-start;
        if(total!==check)throw Error("batch");
        console.log(elapsed/${iterations});`;
      const p=Bun.spawnSync([bins[k],"-e",script]);
      assert.equal(p.exitCode,0,p.stderr.toString());
      const ns=Number(p.stdout.toString());
      assert.ok(Number.isFinite(ns)&&ns>0);
      if(i>=0)samples[k].push(ns);
    }
  }
  results.push({name,iterations,samples});
  console.log(name,...samples.map(a=>{
    const b=a.toSorted((x,y)=>x-y);
    return ((b[49]+b[50])/2).toFixed(1);
  }));
}
await Bun.write(process.argv[2]??"bench/results/short-writer.json",JSON.stringify({
  date:new Date().toISOString(),cpu:cpus()[0].model,versions,runs,warmups,unit:"ns per call",
  order:["Bun","bbun","JS per unit","JS spans"],results
},null,2)+"\n");
