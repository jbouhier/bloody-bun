import {test, expect} from "bun:test";
const run = (...args:string[]) => Bun.spawnSync(["./bbun", ...args]);
for(const code of ["1+2", "Bun.escapeHTML(\"😅<>&'\\\"\")", "Bun.escapeHTML('')", "Bun.nanoseconds() >= 0", "Bun.sleepSync(1)", "JSON.stringify([1,2])"]){
  test(code,()=>{
    const p=run("-p",code);
    expect(p.exitCode).toBe(0);
    expect(p.stdout.toString()).toBe(Bun.spawnSync(["bun","-p",code]).stdout.toString());
  });
}
test("status and diagnostics",()=>{
  expect(run("-e","process.exitCode=7").exitCode).toBe(7);
  expect(run("-p").exitCode).toBe(2);
  expect(run("missing.js").exitCode).toBe(1);
  expect(run("-e","throw Error('oops')").stderr.toString()).toContain("oops");
  expect(run("-e","Bun.sleepSync(-1)").exitCode).toBe(1);
});
test("file execution",()=>{
  for(const prefix of [[],["run"]]) expect(run(...prefix,"bench/example.js","hello").stdout.toString()).toBe("hello\n");
});
test("CommonJS, files and test command",()=>{
  const p=run("test","bench/fixtures/check.cjs");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toContain("pass read JSON");
  expect(run("test","bench/example.js").exitCode).toBe(1);
});
test("ES modules preserve live bindings through re-exports",()=>{
  const result=run("bench/fixtures/esm.mjs");
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toBe("42 2 true\n");
});
test("TypeScript entry and dependencies",()=>{
  const file="bench/fixtures/typescript.ts";
  const p=run("run",file);
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toBe(Bun.spawnSync(["bun",file]).stdout.toString());
  expect(run("test","bench/fixtures/suite.ts").stdout.toString()).toContain("pass typed lookup");
});
test("dynamic import, entry await and errors",()=>{
  const p=run("-e",'const {add}=await import("./bench/fixtures/math.mjs"); console.log(add(20,22))');
  expect(p.stdout.toString()).toBe("42\n");
  expect(run("-e",'await import("./missing.mjs")').exitCode).toBe(1);
  expect(run("-e",'import {missing} from "./bench/fixtures/math.mjs"').exitCode).toBe(1);
});
test("unsettled entry fails",()=>expect(run("-e","await new Promise(()=>{})").exitCode).toBe(1));

import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

test("resolve scoped installed packages through exports",()=>{
  const root=mkdtempSync(join(tmpdir(),"bb-modules-"));
  try {
    const lib=join(root,"node_modules/@demo/lib");
    mkdirSync(lib,{recursive:true});
    mkdirSync(join(root,"src"));
    writeFileSync(join(lib,"package.json"),JSON.stringify({exports:{".":{import:"./a.ts",require:"./b.cjs"},"./x":"./x.js"}}));
    writeFileSync(join(lib,"a.ts"),"export const version: number=1");
    writeFileSync(join(lib,"b.cjs"),"module.exports=2");
    writeFileSync(join(lib,"x.js"),"export default 3");
    const entry=join(root,"src/index.ts");
    writeFileSync(entry,'import {version} from "@demo/lib"; import x from "@demo/lib/x";console.log(version,require("@demo/lib"),x)');
    const p=run(entry);
    expect(p.stderr.toString()).toBe("");
    expect(p.stdout.toString()).toBe("1 2 3\n");
    writeFileSync(entry,'import "@demo/lib/b.cjs"');
    expect(run(entry).exitCode).toBe(1);
  } finally {
    rmSync(root,{recursive:true,force:true});
  }
});

test("bbun executable name",()=>{
  expect(run("--help").stdout.toString()).toStartWith("bbun ");
  expect(run("-p","Bun.argv[0]").stdout.toString()).toBe("bbun\n");
});

test("escapeHTML preserves UTF-16 and coerces values before the unchanged-string path",()=>{
  const p=run("-e",String.raw`
    const text = "a\0\ud800🙂".repeat(1024);
    if (Bun.escapeHTML(text) !== text) throw Error("text changed");
    if (Bun.escapeHTML(42) !== "42") throw Error("coercion");
    if (Bun.escapeHTML(text+"<&") !== text+"&lt;&amp;") throw Error("suffix");
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
});

test("timers drain promises in order, support cancellation and pass arguments",()=>{
  const p=run("-e",`
    const cancel=setTimeout(()=>console.log("wrong"),1);
    clearTimeout(+cancel);
    const skipped=setTimeout(()=>console.log("unref"),60000).unref();
    console.log(skipped.hasRef());
    setTimeout(x=>{console.log(x);queueMicrotask(()=>console.log("job"))},1,"first");
    setTimeout(()=>console.log("second"),1);
    let count=0;
    const interval=setInterval(()=>{
      console.log(++count);
      if(count===2)clearInterval(interval)
    },4);
  `);
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toBe("false\nfirst\njob\nsecond\n1\n2\n");
});
test("await sleep and callback failures affect script completion",()=>{
  expect(run("-e",'await Bun.sleep(2);console.log("awake")').stdout.toString()).toBe("awake\n");
  const p=run("-e",'setTimeout(()=>{throw Error("timer failed")},0)');
  expect(p.exitCode).toBe(1);
  expect(p.stderr.toString()).toContain("timer failed");
  expect(run("-e",'setTimeout(()=>process.exitCode=8,0)').exitCode).toBe(8);
});
test("timer heap handles many cancelled and rescheduled callbacks",()=>{
  const p=run("-e",`
    let count=0;
    for(let i=0;i<1000;i++){
      const timer=setTimeout(()=>{if(++count===500)console.log(count)},i%7);
      if(i%2===0)clearTimeout(timer);
    }
  `);
  expect(p.stdout.toString()).toBe("500\n");
});
