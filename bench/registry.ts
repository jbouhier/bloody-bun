// Self-contained npm registry for deterministic tests and paired benchmarks.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

export function registry(){
  const tarballs=new Map<string,Uint8Array>();
  const packages=new Map<string,any>();
  let requests=0;
  const server=Bun.serve({hostname:"127.0.0.1",port:0,fetch(req){
    requests++;
    const key=decodeURIComponent(new URL(req.url).pathname.slice(1));
    if(tarballs.has(key))return new Response(tarballs.get(key));
    if(packages.has(key))return Response.json(packages.get(key));
    return new Response("Unknown package",{status:404});
  }});
  const url="http://127.0.0.1:"+server.port;
  function publish(name:string,version:string,dependencies:Record<string,string>={},bad=false){
    const folder=mkdtempSync(join(tmpdir(),"bbun-tar-"));
    try{
      const root=name.startsWith("@")?"scoped":"package";
      mkdirSync(join(folder,root));
      const manifest={name,version,dependencies,main:"index.js"};
      writeFileSync(join(folder,root,"package.json"),JSON.stringify(manifest));
      writeFileSync(join(folder,root,"index.js"),'module.exports='+JSON.stringify(version));
      const tar=Bun.spawnSync(["tar","-czf","-",root],{cwd:folder,env:{...process.env,COPYFILE_DISABLE:"1"}});
      assert.equal(tar.exitCode,0);
      const key=name+"/-/"+name.split("/").at(-1)+"-"+version+".tgz";
      tarballs.set(key,tar.stdout);
      const integrity="sha512-"+createHash("sha512").update(bad?"invalid":tar.stdout).digest("base64");
      const info=packages.get(name)??{name,versions:{}};
      info["dist-tags"]={latest:version};
      info.versions[version]={...manifest,dist:{integrity,tarball:url+"/"+key}};
      packages.set(name,info);
    }finally{rmSync(folder,{recursive:true,force:true})}
  }
  return {url,publish,requests:()=>requests,close:()=>server.stop(true)};
}

export async function invoke(bin:string,args:string[],cwd:string,registry:string){
  const env={...process.env,HOME:cwd,LOCALAPPDATA:cwd,BBUN_REGISTRY:registry,BUN_INSTALL_REGISTRY:registry,
    BUN_INSTALL_CACHE_DIR:join(cwd,"cache"),npm_config_registry:registry};
  const start=performance.now();
  const p=Bun.spawn([bin,...args],{cwd,env,stdout:"pipe",stderr:"pipe"});
  const [status,stdout,stderr]=await Promise.all([p.exited,p.stdout.text(),p.stderr.text()]);
  return {status,stdout,stderr,ms:performance.now()-start};
}
