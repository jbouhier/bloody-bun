import {test,expect} from "bun:test";
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,renameSync,linkSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";

const bin=resolve(process.platform==="win32"?"bbun.exe":"bbun");
const tmp=()=>mkdtempSync(join(tmpdir(),"bbun-build-"));
const run=(cwd:string,...args:string[])=>Bun.spawnSync([bin,...args],{cwd});
function ok(p:ReturnType<typeof Bun.spawnSync>){
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  return p.stdout.toString();
}

test("build a portable graph without evaluating its entry or reading sources at runtime",()=>{
  const cwd=tmp();
  try{
    const src=join(cwd,"src");
    mkdirSync(src);
    writeFileSync(join(src,"entry.ts"),`
      import type { Missing } from "./only-types";
      import {count,bump} from "./counter";
      import path from "node:path";
      const data=require("./values.json");
      const {bump:again}=await import("./counter");
      bump(); again();
      console.log(count,data.n,path.basename("/a/b"),import.meta.main);
    `);
    writeFileSync(join(src,"counter.ts"),"export let count:number=0;export function bump(){count++}");
    writeFileSync(join(src,"values.json"),'{"n":"🙂"}');
    const expected=ok(run(cwd,"src/entry.ts"));
    expect(expected).toBe("2 🙂 b true\n");
    expect(ok(run(cwd,"build","src/entry.ts","--outdir=dist"))).toBe("");
    const file=join(cwd,"dist/entry.js");
    const bundle=readFileSync(file,"utf8");
    expect(bundle).not.toContain(cwd);
    expect(bundle).not.toContain("only-types");
    expect(ok(run(cwd,"build","src/entry.ts")).trimEnd()).toBe(bundle.trimEnd());
    renameSync(src,join(cwd,"moved"));
    for(const host of [bin,"bun","node"]){
      expect(ok(Bun.spawnSync([host,file],{cwd}))).toBe(expected);
    }
  }finally{rmSync(cwd,{recursive:true,force:true})}
});

test("bundled import and require choose distinct registry package exports and cache CommonJS cycles",()=>{
  const cwd=tmp();
  try{
    const pkg=join(cwd,"node_modules/pkg");
    mkdirSync(pkg,{recursive:true});
    writeFileSync(join(pkg,"package.json"),JSON.stringify({exports:{import:"./esm.mjs",require:"./common.cjs"}}));
    writeFileSync(join(pkg,"esm.mjs"),'export default "esm";');
    writeFileSync(join(pkg,"common.cjs"),'module.exports="cjs"');
    writeFileSync(join(cwd,"a.js"),'exports.n=1;exports.b=require("./b").n;');
    writeFileSync(join(cwd,"b.js"),'exports.n=require("./a").n+1;');
    writeFileSync(join(cwd,"index.ts"),'import v from "pkg";console.log(v,require("pkg"),require("./a").b)');
    ok(run(cwd,"build","--outfile","dist/app.cjs","index.ts"));
    renameSync(join(cwd,"node_modules"),join(cwd,"hidden"));
    expect(ok(run(cwd,"dist/app.cjs"))).toBe("esm cjs 2\n");
  }finally{rmSync(cwd,{recursive:true,force:true})}
});

test("ESM re-exports and TSX factories keep the same output in a standalone bundle",()=>{
  const cwd=tmp();
  try{
    for(const fixture of ["esm.mjs","typescript.ts","view-test.tsx"]){
      const input=resolve("bench/fixtures",fixture);
      const output=join(cwd,"out.js");
      ok(run(cwd,"build",input,"--outfile="+output));
      expect(ok(run(cwd,output))).toBe(ok(run(cwd,input)));
    }
  }finally{rmSync(cwd,{recursive:true,force:true})}
});

test("build failures preserve prior output and reject aliases of inputs",()=>{
  const cwd=tmp();
  try{
    const output=join(cwd,"out.js"),entry=join(cwd,"entry.js");
    writeFileSync(output,"keep");
    for(const code of ['require("./missing")','import("./"+name)','require(name)','import { x } from "./bad.json"','const x=;']){
      writeFileSync(entry,code);
      writeFileSync(join(cwd,"bad.json"),"{");
      const p=run(cwd,"build","entry.js","--outfile","out.js");
      expect(p.exitCode).toBe(1);
      expect(p.stderr.length).toBeGreaterThan(0);
      expect(readFileSync(output,"utf8")).toBe("keep");
    }
    writeFileSync(entry,'require("./dep")');
    writeFileSync(join(cwd,"dep.js"),'module.exports=42');
    linkSync(join(cwd,"dep.js"),join(cwd,"linked.js"));
    for(const name of ["entry.js","dep.js","linked.js","new/../entry.js"]){
      expect(run(cwd,"build","entry.js","--outfile",name).exitCode).toBe(1);
    }
    expect(readFileSync(entry,"utf8")).toBe('require("./dep")');
    expect(readFileSync(join(cwd,"dep.js"),"utf8")).toBe('module.exports=42');
    expect(run(cwd,"build","entry.js","--outdir","unused","--outfile","oops.js").exitCode).toBe(2);
    expect(existsSync(join(cwd,"oops.js"))).toBe(false);
  }finally{rmSync(cwd,{recursive:true,force:true})}
});

test("bundle resolution separates package roots, conditions and rebuilds",()=>{
  const cwd=tmp();
  try {
    for(const dir of ["east","west"]){
      const pkg=join(cwd,dir,"node_modules/pkg");
      mkdirSync(pkg,{recursive:true});
      writeFileSync(join(pkg,"package.json"),JSON.stringify({exports:{import:"./i.ts",require:"./r.js"}}));
      writeFileSync(join(pkg,"i.ts"),`export default "${dir}-i";`);
      writeFileSync(join(pkg,"r.js"),`module.exports="${dir}-r";`);
      writeFileSync(join(cwd,dir,"a.ts"),'import v from "pkg";export default v+require("pkg")');
      writeFileSync(join(cwd,dir,"b.ts"),'import v from "pkg";export default require("pkg")+v');
    }
    writeFileSync(join(cwd,"index.ts"),`
      import a from "./east/a"; import b from "./east/b";
      import c from "./west/a"; import d from "./west/b";
      console.log(a,b,c,d);
    `);
    const build=()=>{
      ok(run(cwd,"build","index.ts","--outfile","out.js"));
      return ok(run(cwd,"out.js"));
    };
    expect(build()).toBe("east-ieast-r east-reast-i west-iwest-r west-rwest-i\n");
    writeFileSync(join(cwd,"east/node_modules/pkg/i.ts"),'export default "new";');
    expect(build()).toBe("neweast-r east-rnew west-iwest-r west-rwest-i\n");
  } finally {rmSync(cwd,{recursive:true,force:true})}
});

test("shared paths, extension aliases and cycles evaluate a single module record",()=>{
  const cwd=tmp();
  try {
    writeFileSync(join(cwd,"entry.js"),`
      const first=require("./lib");
      console.log(first===require("./lib.ts"),first===require("./lib.js"),first===require("././lib"),first.self);
    `);
    writeFileSync(join(cwd,"lib.ts"),'exports.self=require("./lib")===exports;');
    ok(run(cwd,"build","entry.js","--outfile","out.js"));
    expect(ok(run(cwd,"out.js"))).toBe("true true true true\n");
  } finally {rmSync(cwd,{recursive:true,force:true})}
});
