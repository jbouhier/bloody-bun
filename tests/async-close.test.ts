import {expect,test} from "bun:test";

test("Array.fromAsync awaits return before rejecting with the mapper error",()=>{
  const source=`
    let finish,settled=false;
    const iter={
      [Symbol.asyncIterator](){return this},
      next(){return Promise.resolve({done:false,value:1})},
      return(){return new Promise(r=>{finish=r})}
    };
    const result=Array.fromAsync(iter,()=>{throw new Error("mapper")});
    result.catch(()=>{settled=true});
    for(let i=0;i<10;i++)await 0;
    console.log(typeof finish,settled);
    finish({});
    try{await result}catch(e){console.log(e.message,settled)}
  `;
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["function false","mapper true"]);
});

test("an iterator returning a symbol fails immediately",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    let n=0;
    const iter={next(){if(n++>0)return {done:true};return Symbol("step")}};
    try {Iterator.prototype.toArray.call(iter)}catch(e){console.log(e.name,n)}
  `],{timeout:5000});
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim()).toBe("TypeError 1");
});

test("dependencies with top-level await finish before the importer starts",async()=>{
  const {mkdtempSync,writeFileSync,rmSync}=await import("node:fs");
  const {tmpdir}=await import("node:os");
  const {join}=await import("node:path");
  const dir=mkdtempSync(join(tmpdir(),"bbun-dependency-"));
  try {
    writeFileSync(join(dir,"dep.mjs"),'await 0;console.log("dependency");export default 42;');
    const entry=join(dir,"entry.mjs");
    writeFileSync(entry,`
      let state="before";Promise.resolve().then(()=>{state="after"});
      console.log("importer");
      import answer from "./dep.mjs";
      console.log(state,answer);
    `);
    const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
    const p=Bun.spawnSync([bin,entry],{timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["dependency","importer","before 42"]);
  } finally {rmSync(dir,{recursive:true,force:true})}
});
