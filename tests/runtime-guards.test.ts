import {expect,test} from "bun:test";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
function run(...args:string[]){
  const p=Bun.spawnSync([bin,...args],{timeout:1500});
  expect(p.exitCode).toBe(0);
  return p.stdout.toString().trim();
}
test("cyclic default imports remain live during module initialization",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-default-"));
  try{
    const entry=join(dir,"main.js");
    writeFileSync(entry,`export default 4+3;import v from "./main.js";console.log(v)`);
    expect(run(entry)).toBe("7");
    writeFileSync(entry,`export default class C{};import v from "./main.js";console.log(new v() instanceof C)`);
    expect(run(entry)).toBe("true");
  }finally{rmSync(dir,{recursive:true,force:true})}
});
test("stack exhaustion is a catchable RangeError",()=>{
  expect(run("-e",`function f(){return f()}try{f()}catch(e){console.log(e.name)}`)).toBe("RangeError");
});
test("slice rejects invalid array length before reading elements",()=>{
  expect(run("-e",`try{Array.prototype.slice.call({length:2**32,get 0(){throw 1}})}catch(e){console.log(e.name)}`)).toBe("RangeError");
});

test("dynamic import returns promises, converts specifiers and rejects loading errors",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-dynamic-"));
  try{
    writeFileSync(join(dir,"dep.js"),'console.log("loaded");export const x=7;');
    const entry=join(dir,"entry.js");
    writeFileSync(entry,`
      const p=import({toString(){console.log("convert");return "./dep.js"}});
      console.log(p instanceof Promise);
      console.log((await p).x,(await import("./dep.js")).x);
      const err=import({toString(){throw 42}});
      try{await err}catch(e){console.log(e)}
      const missing=import("./missing.js");
      try{await missing}catch(e){console.log("missing")}
    `);
    expect(run(entry).split(/\r?\n/)).toEqual(["convert","true","loaded","7 7","42","missing"]);
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("module namespaces expose sorted live local and indirect exports",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-export-"));
  try{
    writeFileSync(join(dir,"dep.js"),`
      let x=2;export {x as z};export function bump(){x++}
      export {z as a} from "./dep.js";
      export default 3;
    `);
    const entry=join(dir,"entry.js");
    writeFileSync(entry,`
      const m=await import("./dep.js");
      console.log(Object.keys(m).join(),Object.getPrototypeOf(m)===null,Object.isExtensible(m));
      m.bump();console.log(m.a,m.z,m.default,Reflect.set(m,"z",5),Object.prototype.toString.call(m));
    `);
    expect(run(entry).split(/\r?\n/)).toEqual(["a,bump,default,z true false","3 3 3 false [object Module]"]);
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("source phase rejects JavaScript without running it",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-source-"));
  try{
    writeFileSync(join(dir,"dep.js"),'console.log("evaluated")');
    const entry=join(dir,"entry.js");
    writeFileSync(entry,'try{await import.source("./dep.js")}catch(e){console.log(e.name)}');
    expect(run(entry)).toBe("SyntaxError");
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("rejects duplicate or unresolved module exports before evaluation",()=>{
  for(const code of ["let a; export {a}; export {a}","export {missing}","export {} null"]){
    const p=Bun.spawnSync([bin,"-e",'console.log("started");'+code],{timeout:1500});
    expect(p.exitCode).toBe(1);
    expect(p.stdout.toString()).toBe("");
  }
});

test("star exports omit conflicting names and bad module syntax rejects with SyntaxError",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-star-"));
  try{
    for(const name of ["a","b"])writeFileSync(join(dir,name+".js"),"export var x=1;");
    writeFileSync(join(dir,"both.js"),'export * from "./a.js";export * from "./b.js"');
    writeFileSync(join(dir,"bad.js"),'export {x} from "./both.js"');
    writeFileSync(join(dir,"syntax.js"),"let a;let a;");
    const entry=join(dir,"entry.js");
    writeFileSync(entry,`
      const m=await import("./both.js");console.log("x" in m);
      for(const path of ["./bad.js","./syntax.js"]){
        try{await import(path)}catch(e){console.log(e.name)}
      }
    `);
    expect(run(entry).split(/\r?\n/)).toEqual(["false","SyntaxError","SyntaxError"]);
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("deferred imports evaluate once on first string access and share namespace identity",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-deferred-"));
  try{
    writeFileSync(join(dir,"dep.js"),'console.log("module"); export const x=3;');
    const entry=join(dir,"entry.js");
    writeFileSync(entry,`
      import defer * as m from "./dep.js";
      const other=await import.defer("./dep.js");
      console.log(m===other,Object.prototype.toString.call(m),typeof m.then);
      console.log(m.x,other.x);
    `);
    expect(run(entry).split(/\r?\n/)).toEqual(["true [object Deferred Module] undefined","module","3 3"]);
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("deferred imports resolve transitive dependencies before running any body",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-deps-"));
  try{
    writeFileSync(join(dir,"dep.js"),'import "./missing.js";console.log("dep")');
    writeFileSync(join(dir,"parent.js"),'import defer * as m from "./dep.js";console.log("parent")');
    const entry=join(dir,"entry.js");
    writeFileSync(entry,'try{await import("./parent.js")}catch(e){console.log("missing")}');
    expect(run(entry)).toBe("missing");
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("strict compound assignments recheck global bindings after getter side effects",()=>{
  expect(run("-e",`
    Object.defineProperty(globalThis,"testSlot",{configurable:true,get(){delete this.testSlot;return 2}});
    function assign(){"use strict";testSlot+=2}
    try{assign()}catch(e){console.log(e.name)}
    console.log("testSlot" in globalThis)
  `)).toBe("ReferenceError\nfalse");
});
test("deep constructor forwarding initializes every class in base-to-derived order",()=>{
  expect(run("-e",`let n=0;class Base{value=++n}let C=Base;
    for(let j=0;j<150;j++) C=class extends C { constructor(){super()} top=++n };
    const instance=new C();console.log(instance.value,instance.top,instance instanceof Base)`)).toBe("1 151 true");
});
