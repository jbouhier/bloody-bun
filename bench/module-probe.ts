// Count boundary traffic independently of the timed runs. Only the bootstrap
// and version changed between 0.6.3 and 0.6.4 in the runtime sources.
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {cases} from "./module-fixtures";

const results=[];
for(const revision of ["v0.6.3","working-tree"]){
  const dir=mkdtempSync(join(tmpdir(),"bbun-load-"));
  try {
    for(const path of ["native","src","engine","workspace.blood","tools","package.blood","package.lock"])cpSync(path,join(dir,path),{recursive:true});
    if(revision!=="working-tree"){
      const old=Bun.spawnSync(["git","show",revision+":src/main.blood"]);
      assert.equal(old.exitCode,0);
      await Bun.write(join(dir,"src/main.blood"),old.stdout);
    }
    const file=join(dir,"native/src/jsc.c");
    const source=await Bun.file(file).text();
    const anchor="JSValueRef result = JSValueMakeFromJSONString(ctx, json);";
    assert.ok(source.includes(anchor));
    await Bun.write(file,source.replace(anchor,`
    if(mode==2 || mode==3) fprintf(stderr,"%zu\\n",JSStringGetLength(json));
    ${anchor}`));
    const build=Bun.spawnSync(["bash","tools/build.sh"],{cwd:dir});
    assert.equal(build.exitCode,0,build.stderr.toString());
    for(const [name,fileName,load] of cases){
      const script=`
        const path="./bench/fixtures/${fileName}",first=${load};
        console.error("primed");
        for(let i=0;i<128;i++)if((${load})!==first)throw Error("identity");
      `;
      const p=Bun.spawnSync([join(dir,"bbun"),"-e",script]);
      assert.equal(p.exitCode,0,p.stderr.toString());
      const lines=p.stderr.toString().trim().split("\n");
      const split=lines.indexOf("primed");
      assert.ok(split>0);
      const repeated=lines.slice(split+1).map(Number);
      assert.ok(repeated.every(n=>n>0));
      assert.equal(repeated.length,revision==="working-tree"?0:128);
      results.push({revision,name,initialLoads:split,repeatedLoads:repeated.length,
        repeatedJSONUnits:repeated.reduce((sum,n)=>sum+n,0)});
    }
  } finally {rmSync(dir,{recursive:true,force:true})}
}
console.table(results);
await Bun.write("bench/results/module-probe.json",JSON.stringify(results,null,2)+"\n");
