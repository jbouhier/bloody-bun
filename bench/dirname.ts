// Exercise the public API with varied paths and consume the returned strings.
import assert from "node:assert/strict"
import {graph,graphs} from "./bundle-graphs"
import {mkdtempSync,rmSync} from "node:fs"
import {cpus,tmpdir} from "node:os"
import {resolve} from "node:path"

const bins=[Bun.which("bun")!,resolve(process.argv[2]),resolve("bbun")]
const versions=bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim())
const cases=[
  ["Module path",["/app/src/main.ts","/repo/node_modules/lib/index.js","./a/b.mjs","src/nested/test.ts"]],
  ["Leaf only",["index.js","main.ts",".env.local","README"]],
  ["Trailing slash",["foo/bar/","/app/test///","a//b/c/","./b/lib////"]],
  ["Unicode",["東京/lib.js","/🐇/a.ts","./δοκιμή/data","路径/模块/index.js"]],
  ["Long prefix",["src/", "node_modules/", "packages/", "lib/"].map(part=>part.repeat(64)+"index.ts")]
] as const
const runs=100,warmups=5,iterations=1024
const orders=[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]]
const results=[]
const graphResults=[]
for(const [name,paths] of cases){
  const script=`
    const p=require("node:path"),paths=${JSON.stringify(paths)};
    const expected=${JSON.stringify(paths.map(x=>require("node:path").dirname(x)))};
    for(let i=0;i<paths.length;i++)if(p.dirname(paths[i])!==expected[i])throw Error(paths[i]);
    function batch(){
      let sum=0;
      for(let i=0;i<${iterations};i++){
        const dir=p.dirname(paths[i%paths.length]);
        sum+=dir.length+dir.charCodeAt(dir.length-1);
      }
      return sum;
    }
    const check=batch(),start=Bun.nanoseconds(),total=batch(),elapsed=Bun.nanoseconds()-start;
    if(check!==total)throw Error("inconsistent result");
    console.log(elapsed/${iterations});`
  const samples=bins.map(()=>[] as number[])
  for(let i=-warmups;i<runs;i++){
    for(const k of orders[(i+6)%6]){
      const p=Bun.spawnSync([bins[k],"-e",script])
      assert.equal(p.exitCode,0,p.stderr.toString())
      const ns=Number(p.stdout.toString())
      assert.ok(Number.isFinite(ns)&&ns>0)
      if(i>=0)samples[k].push(ns)
    }
  }
  results.push({name,samples})
  console.log(name,...samples.map(a=>{
    const s=a.toSorted((x,y)=>x-y)
    return ((s[49]+s[50])/2).toFixed(1)
  }))
}
// End-to-end control. Include startup and the first evaluation of each module.
for(const name of graphs){
  const root=mkdtempSync(resolve(tmpdir(),"bbun-dirname-"))
  try{
    const expected=graph(root,name)
    const entry=resolve(root,"index.ts")
    const samples=bins.map(()=>[] as number[])
    for(let i=-warmups;i<runs;i++){
      for(const k of orders[(i+6)%6]){
        const start=performance.now()
        const p=Bun.spawnSync([bins[k],entry])
        const ms=performance.now()-start
        assert.equal(p.exitCode,0,p.stderr.toString())
        assert.equal(p.stdout.toString().trim(),String(expected))
        if(i>=0)samples[k].push(ms)
      }
    }
    graphResults.push({name,samples})
    console.log(name,...samples.map(a=>{
      const s=a.toSorted((x,y)=>x-y)
      return ((s[49]+s[50])/2).toFixed(3)
    }))
  }finally{rmSync(root,{recursive:true,force:true})}
}
await Bun.write(process.argv[3]??"bench/results/dirname.json",JSON.stringify({
  date:new Date().toISOString(),cpu:cpus()[0].model,versions,runs,warmups,iterations,unit:"ns per call",
  order:["Bun","bbun baseline","bbun candidate"],results,graphUnit:"ms per process",graphResults
},null,2)+"\n")
