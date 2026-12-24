import assert from "node:assert/strict";
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {cpus,tmpdir} from "node:os";
import {registry,invoke} from "./registry";

const r=registry(), bins=[Bun.which("bun")!,resolve("bbun")];
const runs=100,warmups=5, results=[];
const name="bbun-example-pkg", child="bbun-example-leaf";
r.publish(child,"1.0.0");
r.publish(name,"1.0.0",{[child]:"^1.0.0"});
r.publish(name,"1.1.0",{[child]:"^1.0.0"});

async function sample(j:number,cmd:string){
  const cwd=mkdtempSync(join(tmpdir(),"bbun-timing-"));
  const file=join(cwd,"package.json");
  const project=(range?:string)=>writeFileSync(file,JSON.stringify({private:true,dependencies:range?{[name]:range}:{}}));
  const run=async(args:string[])=>{
    const p=await invoke(bins[j],args,cwd,r.url);
    assert.equal(p.status,0,cmd+": "+p.stderr);
    return p.ms;
  };
  try{
    project(cmd==="add"?undefined:cmd==="update"?"1.0.0":"^1.0.0");
    if(cmd==="remove" || cmd==="update" || cmd==="locked"){
      await run(["install"]);
      if(cmd==="update")project("^1.0.0");
      if(cmd==="locked")rmSync(join(cwd,"node_modules"),{recursive:true});
    }
    const args=cmd==="install"||cmd==="locked"?["install"]:[cmd,name];
    const ms=await run(args);
    const installed=(pkg:string)=>join(cwd,"node_modules",pkg,"package.json");
    const deps=JSON.parse(readFileSync(file,"utf8")).dependencies??{};
    if(cmd==="remove"){
      assert.ok(!(name in deps) && !existsSync(installed(name)) && !existsSync(installed(child)));
    }else{
      assert.ok(deps[name]);
      for(const [id,v] of [[name,"1.1.0"],[child,"1.0.0"]]){
        assert.equal(JSON.parse(readFileSync(installed(id),"utf8")).version,v);
      }
    }
    return ms;
  }finally{rmSync(cwd,{recursive:true,force:true})}
}
try{
 for(const cmd of ["install","locked","add","remove","update"]){
   const samples:number[][]=[[],[]];
   for(let i=-warmups;i<runs;i++){
     for(const j of i%2?[1,0]:[0,1]){
       const ms=await sample(j,cmd);
       if(i>=0)samples[j].push(ms);
     }
   }
   console.log(cmd,samples.map(a=>{const s=a.toSorted((x,y)=>x-y);return ((s[49]+s[50])/2).toFixed(2)}));
   results.push({cmd,samples});
 }
 assert.ok(r.requests()>runs);
 await Bun.write("site/public/packages.json",JSON.stringify({
   date:new Date().toISOString(),cpu:cpus()[0].model,runs,warmups,
   versions:bins.map(bin=>Bun.spawnSync([bin,"--version"]).stdout.toString().trim()),results
 },null,2)+"\n");
}finally{r.close()}
