import {test,expect} from "bun:test";
import {mkdtempSync,rmSync,readFileSync,statSync,existsSync,writeFileSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {registry,invoke} from "../bench/registry";

test("locked installs, update, scoped dev deps, conflict nesting and rollback",async()=>{
  const r=registry(),cwd=mkdtempSync(join(tmpdir(),"bbun-ci-"));
  const run=(...args:string[])=>invoke(resolve(process.platform==="win32"?"bbun.exe":"bbun"),args,cwd,r.url);
  const ok=async(...args:string[])=>{
    const p=await run(...args);
    expect(p.stderr).toBe("");
    expect(p.status).toBe(0);
  };
  const read=(file:string)=>JSON.parse(readFileSync(join(cwd,file),"utf8"));
  try{
    r.publish("leaf","1.0.0");
    r.publish("leaf","2.0.0");
    r.publish("parent","1.0.0",{leaf:"^1.0.0"});
    r.publish("@test/tool","2.0.0");
    writeFileSync(join(cwd,"package.json"),JSON.stringify({private:true,scripts:{test:"echo ok"}}));
    await ok("add","parent","leaf@2.0.0");
    await ok("add","-D","@test/tool");
    expect(read("package.json").scripts.test).toBe("echo ok");
    expect(read("package.json").devDependencies["@test/tool"]).toBe("^2.0.0");
    expect(read("node_modules/parent/node_modules/leaf/package.json").version).toBe("1.0.0");
    const count=r.requests();
    const lockInode=statSync(join(cwd,"bbun.lock")).ino;
    r.publish("parent","1.1.0",{leaf:"^1.0.0"});
    await ok("install");
    expect(r.requests()).toBe(count);
    expect(statSync(join(cwd,"bbun.lock")).ino).toBe(lockInode);
    expect(read("bbun.lock").parent.version).toBe("1.0.0");
    await ok("update","parent");
    expect(read("bbun.lock").parent.version).toBe("1.1.0");
    const before=read("bbun.lock");
    r.publish("broken","1.0.0",{},true);
    for(const bad of ["broken","missing","../escape","@a/..","parent@9.0.0"]){
      expect((await run("add",bad)).status).not.toBe(0);
      expect(read("bbun.lock")).toEqual(before);
      expect(read("package.json").dependencies.parent).toBe("^1.0.0");
      expect(read("node_modules/parent/package.json").version).toBe("1.1.0");
    }
    await ok("remove","parent","@test/tool");
    expect(existsSync(join(cwd,"node_modules/parent"))).toBe(false);
    expect(Object.keys(read("bbun.lock"))).toEqual(["leaf"]);
    expect(existsSync(join(cwd,".bbun-stage"))).toBe(false);
  }finally{r.close();rmSync(cwd,{recursive:true,force:true})}
},30000);

test("unmanaged dependencies survive the first install",async()=>{
  const cwd=mkdtempSync(join(tmpdir(),"bbun-ci-"));
  try{
    mkdirSync(join(cwd,"node_modules"));
    writeFileSync(join(cwd,"node_modules/user-file"),"kept");
    writeFileSync(join(cwd,"package.json"),"{}");
    const p=await invoke(resolve(process.platform==="win32"?"bbun.exe":"bbun"),["install"],cwd,"https://registry.npmjs.org");
    expect(p.status).toBe(0);
    const backup=p.stderr.trim().split(" ").at(-1)!;
    expect(readFileSync(join(cwd,backup,"user-file"),"utf8")).toBe("kept");
  }finally{rmSync(cwd,{recursive:true,force:true})}
});

test("a corrupt cache entry is fetched again from the registry and verified",async()=>{
  const r=registry(),cwd=mkdtempSync(join(tmpdir(),"bbun-ci-"));
  try{
    r.publish("leaf","1.0.0");
    const run=(...args:string[])=>invoke(resolve(process.platform==="win32"?"bbun.exe":"bbun"),args,cwd,r.url);
    expect((await run("add","leaf")).status).toBe(0);
    const pin=JSON.parse(readFileSync(join(cwd,"bbun.lock"),"utf8")).leaf;
    const key=Buffer.from(pin.integrity.slice(7),"base64").toString("hex");
    const cache=join(cwd,process.platform==="darwin"?"Library/Caches/bbun":
      process.platform==="win32"?"bbun":".cache/bbun",key);
    const original=readFileSync(cache);
    writeFileSync(cache,"corrupt");
    const count=r.requests();
    expect((await run("install")).status).toBe(0);
    expect(r.requests()).toBe(count+1);
    expect(readFileSync(cache)).toEqual(original);
  }finally{r.close();rmSync(cwd,{recursive:true,force:true})}
});
