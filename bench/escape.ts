// Keep VM startup outside the timer. Each trial uses fresh processes and
// rotates execution order. Verify exact output before timing a batch.
import assert from "node:assert/strict";
import {cpus} from "node:os";
import {resolve} from "node:path";

const bins=[Bun.which("bun")!,resolve(process.argv[2]),resolve("bbun")];
const cases=[
  ["short plain","alpha beta",1,5000],
  ["short markup",'<p id="x">a&b</p>',1,3000],
  ["Latin-1 plain","hello world ".repeat(5),1024,24],
  ["Latin-1 sparse","a".repeat(255)+"&",256,16],
  ["Latin-1 dense",'<a href="x">y&z</a>',3200,10],
  ["UTF-16 plain","🐇 hello 東京 ".repeat(5),1024,24],
  ["UTF-16 sparse","東".repeat(255)+"<",256,16],
  ["UTF-16 dense","<a href='x'>&🙂</a>",3200,10]
] as const;
const entities:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"};
const fixtures=cases.map(([name,chunk,repeats,iterations])=>({
  name,chunk,repeats,iterations,escaped:chunk.replace(/[&<>"']/g,c=>entities[c])
}));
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
  const t=Bun.nanoseconds();
  const sum=batch(x,iterations);
  const elapsed=Bun.nanoseconds()-t;
  if(sum!==expected)throw Error(name);
  results.push(elapsed/iterations);
}
console.log(JSON.stringify(results));`;
const runs=100,warmups=5;
const results=fixtures.map(({name,chunk,repeats,iterations})=>({name,units:chunk.length*repeats,iterations,samples:bins.map(()=>[] as number[])}));
for(let i=-warmups;i<runs;i++){
  for(const j of [[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]][(i+6)%6]){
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
const versions=bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim());
await Bun.write(process.argv[3]??"site/public/escape.json",JSON.stringify({
  date:new Date().toISOString(),cpu:cpus()[0].model,versions,unit:"ns per call",
  order:["Bun","bbun baseline","bbun candidate"],runs,warmups,results
},null,2)+"\n");
