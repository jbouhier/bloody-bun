import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync,unlinkSync} from "node:fs";
import {tmpdir,cpus} from "node:os";
import {join,resolve} from "node:path";
import {graphs,graph} from "./bundle-graphs";

const bins=[Bun.which("bun")!,resolve(process.argv[2]),resolve("bbun")];
const versions=bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim());
const runs=100,warmups=5;
const orders=[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]];
const results=[];
for(const name of graphs){
  const cwd=mkdtempSync(join(tmpdir(),"bbun-graph-"));
  try{
    const expected=graph(cwd,name);
    const samples=bins.map(()=>[] as number[]);
    let original:Buffer|undefined;
    for(let i=-warmups;i<runs;i++){
      for(const j of orders[(i+6)%6]){
        const args=[bins[j],"build","index.ts","--outfile","app.js"];
        const start=performance.now();
        const p=Bun.spawnSync(args,{cwd});
        const ms=performance.now()-start;
        assert.equal(p.exitCode,0,p.stderr.toString());
        const path=join(cwd,"app.js");
        if(j!==0){
          const bytes=readFileSync(path);
          original??=bytes;
          assert.ok(original.equals(bytes),"bbun output changed for "+name);
        }
        const run=Bun.spawnSync([bins[0],"app.js"],{cwd});
        assert.equal(run.exitCode,0,run.stderr.toString());
        assert.equal(run.stdout.toString(),expected+"\n");
        unlinkSync(path);
        if(i>=0)samples[j].push(ms);
      }
    }
    results.push({name,expected,samples});
    console.log(name,...samples.map(a=>{
      const s=a.toSorted((x,y)=>x-y);return ((s[49]+s[50])/2).toFixed(2)
    }));
  } finally {rmSync(cwd,{recursive:true,force:true})}
}
await Bun.write(process.argv[3]??"site/public/bundles.json",JSON.stringify({
  date:new Date().toISOString(),cpu:cpus()[0].model,versions,unit:"ms per build",
  order:["Bun","bbun baseline","bbun candidate"],runs,warmups,results
},null,2)+"\n");
