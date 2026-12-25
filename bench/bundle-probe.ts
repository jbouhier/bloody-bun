// Count parser invocations separately from the timed builds.
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {graphs,graph} from "./bundle-graphs";

const results=[];
for(const revision of ["v0.6.5","working-tree"]){
  const dir=mkdtempSync(join(tmpdir(),"bbun-parse-"));
  try {
    for(const path of ["native","src","tools","package.blood","package.lock"])
      cpSync(path,join(dir,path),{recursive:true});
    if(revision!=="working-tree"){
      // The tagged manifest still looks for these adapters under src/.
      for(const file of ["jsc.c","fetch.c","server.c"])
        cpSync(join(dir,"native/src",file),join(dir,"src",file));
      for(const path of ["src/main.blood","src/modules.blood","src/bundle.blood","src/loader.blood","src/packages.blood","package.blood"]){
        const old=Bun.spawnSync(["git","show",revision+":"+path]);
        assert.equal(old.exitCode,0);
        await Bun.write(join(dir,path),old.stdout);
      }
    }
    const file=join(dir,"src/parser.c");
    const source=await Bun.file(file).text();
    const anchor="if (size > UINT32_MAX)";
    assert.ok(source.includes(anchor));
    await Bun.write(file,"#include <stdio.h>\n"+source.replace(anchor,`fprintf(stderr,"%zu\\n",size);
    ${anchor}`));
    const build=Bun.spawnSync(["bash","tools/build.sh"],{cwd:dir});
    assert.equal(build.exitCode,0,build.stderr.toString());
    for(const name of graphs){
      const cwd=join(dir,name);
      graph(cwd,name);
      const p=Bun.spawnSync([join(dir,"bbun"),"build","index.ts","--outfile","app.js"],{cwd});
      assert.equal(p.exitCode,0,p.stderr.toString());
      const sizes=p.stderr.toString().trim().split("\n").map(Number);
      assert.ok(sizes.every(n=>n>0));
      // Simple static modules can reuse the transform tree for their edges.
      const files=name==="Linear chain"?33:34;
      assert.equal(sizes.length,files*(revision==="working-tree"?1:2));
      results.push({revision,name,calls:sizes.length,bytes:sizes.reduce((a,b)=>a+b,0)});
    }
  } finally {rmSync(dir,{recursive:true,force:true})}
}
console.table(results);
await Bun.write("bench/results/bundle-probe.json",JSON.stringify(results,null,2)+"\n");
