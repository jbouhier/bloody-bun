import {test, expect} from "bun:test";
const run = (...args:string[]) => Bun.spawnSync([process.platform==="win32"?"./bbun.exe":"./bbun", ...args]);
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
  for(const prefix of [[],["run"]]) expect(run(...prefix,"bench/fixtures/example.js","hello").stdout.toString()).toBe("hello\n");
});
test("CommonJS, files and test command",()=>{
  const p=run("test","bench/fixtures/check.cjs");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toContain("pass read JSON");
  expect(run("test","bench/fixtures/example.js").exitCode).toBe(1);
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
import {join,resolve} from "node:path";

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

test("POSIX path functions match Bun for relative, absolute, trailing and dotted paths",()=>{
  const code=`
    const p=require('node:path');
    for (const input of ["","/","//","///a","//a","/a/b/","a//b","../a/./b","a/../",".","..","...","a.",".env",".env.local","🙂/index.ts"]) {
      const {root,dir,base,ext,name}=p.parse(input);
      console.log(JSON.stringify([input,p.normalize(input),p.resolve(input),p.dirname(input),p.basename(input),p.extname(input),root,dir,base,ext,name,p.join('p',input),p.relative('a',input)]));
    }
  `;
  const expected=Bun.spawnSync(["bun","-e",code]);
  expect(expected.exitCode).toBe(0);
  expect(run("-e",code).stdout.toString()).toBe(expected.stdout.toString());
});
test("built-ins work in ESM, dynamic imports and CommonJS",()=>{
  const p=run("-e",`
    import path,{join} from "node:path";
    import {readFileSync,existsSync} from "fs";
    import {setTimeout as pause} from "node:timers/promises";
    const {readFile}=await import("node:fs/promises");
    const f=join(process.cwd(),"bench","fixtures","data.json");
    console.log(path===require("path"),existsSync(f),readFileSync(f,"utf8")===await readFile(f,"utf-8"));
    console.log(await pause(1,42));
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString()).toBe("true true true\n42\n");
});
test("environment access uses the child process and supports local overrides",()=>{
  const p=Bun.spawnSync([process.platform==="win32"?"./bbun.exe":"./bbun","-e",`
    console.log(process.env.BBUN_TEST_VALUE,Bun.env===process.env);
    Bun.env.BBUN_TEST_VALUE=12;
    console.log(process.env.BBUN_TEST_VALUE=== '12');
    delete process.env.BBUN_TEST_VALUE;
    console.log(process.env.BBUN_TEST_VALUE);
  `],{env:{...process.env,BBUN_TEST_VALUE:"example"}});
  expect(p.stdout.toString()).toBe("example true\ntrue\nundefined\n");
});

test("TSX and JSX compose local components, fragments, spreads and nested expressions",()=>{
  const p=run("bench/fixtures/view-test.tsx");
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(JSON.parse(p.stdout.toString())).toEqual({
    tag:"fragment",props:null,children:[{
      tag:"section",props:{title:"A > B",hidden:true,"data-num":2},children:[
        {tag:"span",props:{"data-id":"label"},children:["Hello & welcome, ","Ada","!"]},
        {tag:"b",props:null,children:["Ada"]}
      ]
    }]
  });
});

test("test discovery isolates suites and continues after a failure",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-tests-"));
  try{
    mkdirSync(join(dir,"nested"));
    mkdirSync(join(dir,"node_modules"));
    writeFileSync(join(dir,"node_modules","ignored.test.js"),"throw Error('unexpected')");
    writeFileSync(join(dir,"helper.js"),"throw Error('unexpected')");
    writeFileSync(join(dir,"a.test.ts"),`
      import {describe,it,test,expect,beforeAll,afterAll,beforeEach,afterEach} from "bun:test";
      globalThis.suiteMarker=true;
      const calls: string[]=[];
      beforeAll(()=>calls.push("start"));
      beforeEach(()=>calls.push("before"));
      afterEach(()=>calls.push("after"));
      afterAll(()=>console.log(calls.join(",")));
      describe("group",()=>{
        beforeEach(async()=>{await Bun.sleep(1);calls.push("inner")});
        afterEach(()=>calls.push("done"));
        test.skip("unused",()=>{throw Error("unexpected")});
        it("first",()=>{
          expect({value:[1,2]}).toEqual({value:[1,2]});
          expect("text").not.toMatch(/absent/);
          expect(()=>{throw TypeError("oops")}).toThrow(TypeError);
          calls.push("one");
        });
        test("second",()=>expect(1).toBe(2));
      });
    `);
    writeFileSync(join(dir,"nested","b_spec.cjs"),`
      const {test,expect}=require("bun:test");
      test("ignored",()=>{throw Error("unexpected")});
      test.only("independent",()=>expect(globalThis.suiteMarker).toBeUndefined());
    `);
    const p=Bun.spawnSync([resolve(process.platform==="win32"?"bbun.exe":"bbun"),"test"],{cwd:dir});
    expect(p.exitCode).toBe(1);
    expect(p.stdout.toString()).toContain("pass group > first");
    expect(p.stdout.toString()).toContain("start,before,inner,one,done,after,before,inner,done,after");
    expect(p.stdout.toString()).toContain("pass independent");
    expect(p.stderr.toString()).toContain("fail group > second");
    expect(p.stderr.toString()).not.toContain("unexpected");
    const q=run("test",join(dir,"nested"),join(dir,"nested","b_spec.cjs"));
    expect(q.exitCode).toBe(0);
    expect(q.stdout.toString()).toBe("pass independent\n");
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("lazy API groups preserve user overrides and initialize once",()=>{
  const p=run("-e",`
    const stub=()=>42;
    globalThis.fetch=stub;
    const original=Response;
    console.log(fetch===stub,Response===original,new Headers().has("a"));
    console.log(require("node:timers").setTimeout===setTimeout);
    Bun.sleep(1).then(()=>console.log("done"));
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString()).toBe("true true false\ntrue\ndone\n");
});

test("test name selection matches nested suite names across files and skips unrelated hooks",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-select-"));
  try{
    writeFileSync(join(dir,"a.test.js"),`
      const {describe,test,beforeAll}=require("bun:test");
      beforeAll(()=>{throw Error("unselected")});
      test("other",()=>{});
    `);
    writeFileSync(join(dir,"b.test.ts"),`
      import {describe,test,beforeAll} from "bun:test";
      describe("math",()=>{
        describe("integer",()=>{
          test("adds 2",()=>console.log("matched"));
          test("subtracts 1",()=>{throw Error("unselected")});
        });
      });
    `);
    for(const args of [["-t","^math integer adds [0-9]$",dir],[dir,"--test-name-pattern=adds 2"]]){
      const reference=Bun.spawnSync(["bun","test",...args]);
      const p=run("test",...args);
      expect(reference.exitCode).toBe(0);
      expect(p.exitCode).toBe(reference.exitCode);
      expect(p.stdout.toString()).toContain("pass math > integer > adds 2");
      expect(p.stderr.toString()).not.toContain("unselected");
    }
    expect(run("test",dir,"-t","absent").exitCode).toBe(1);
    expect(run("test",dir,"--test-name-pattern","absent","--pass-with-no-tests").exitCode).toBe(0);
    expect(run("test",dir,"-t","[").exitCode).toBe(1);
    expect(run("test",dir,"-t").exitCode).toBe(2);
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("table cases, async assertions and property paths match Bun",()=>{
  const fixture="./bench/fixtures/parameterized.ts";
  for(const [pattern,count] of [[".",9],["^multiply by 5 row 2",1],["^lookup Ada$",1]] as const){
    const args=["test",fixture,"-t",pattern];
    const bun=Bun.spawnSync(["bun",...args]);
    const p=run(...args);
    expect(bun.exitCode).toBe(0);
    expect(bun.stderr.toString()).toContain(count+" pass");
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    expect(p.stdout.toString().match(/^pass /gm)?.length).toBe(count);
  }
});

test("negation and wrong promise outcomes fail cases and allow the suite to continue",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-match-"));
  try{
    const file=join(dir,"errors.test.js");
    writeFileSync(file,`
      const {test,expect}=require('bun:test');
      test('resolved',()=>expect(Promise.resolve(1)).rejects.not.toBe(2));
      test('rejected',()=>expect(Promise.reject(1)).resolves.not.toBe(2));
      test('missing',()=>expect({}).toHaveProperty('missing',undefined));
      test('subset',()=>expect({x:{a:1}}).toMatchObject({x:{a:2}}));
      test('negated',()=>expect([{a:1}]).not.toContainEqual({a:1}));
      test('last',()=>expect(3).toBeLessThanOrEqual(3));
    `);
    const p=run("test",file);
    expect(p.exitCode).toBe(1);
    expect(p.stderr.toString().match(/^fail /gm)?.length).toBe(5);
    expect(p.stdout.toString()).toBe("pass last\n");
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("Bun.write and Bun.file round-trip UTF-8, binary views, copies and empty files like Bun",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-write-"));
  try{
    const code=String.raw`
      const file=Bun.file("nested/a.bin");
      console.log(await file.exists());
      console.log(await Bun.write(file,"hi🙂\0"),JSON.stringify(await file.text()));
      console.log(file.name,Bun.file(file.name).size);
      const bytes=new Uint8Array([99,0,255,12,77]);
      console.log(await file.write(bytes.subarray(1,4)),[...await file.bytes()].join(","));
      console.log(await Bun.write("copy.bin",file),[...new Uint8Array(await Bun.file("copy.bin").arrayBuffer())].join(","));
      console.log(await Bun.write("empty",new ArrayBuffer(0)),(await Bun.file("empty").bytes()).length);
      console.log(await file.write(new DataView(bytes.buffer,2,2)),[...await file.bytes()].join(","));
      console.log(await file.write(bytes.buffer),[...await file.bytes()].join(","));
    `;
    const outputs=[Bun.which("bun")!,resolve(process.platform==="win32"?"bbun.exe":"bbun")].map((bin,index)=>{
      const cwd=join(dir,String(index));
      mkdirSync(cwd);
      const p=Bun.spawnSync([bin,"-e",code],{cwd});
      expect(p.stderr.toString()).toBe("");
      expect(p.exitCode).toBe(0);
      return p.stdout.toString();
    });
    expect(outputs[1]).toBe(outputs[0]);
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test("Node file writes respect append and exclusive flags and reject invalid data before truncating",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-node-io-"));
  try{
    const p=Bun.spawnSync([resolve(process.platform==="win32"?"bbun.exe":"bbun"),"-e",String.raw`
      import {writeFileSync,readFileSync,appendFileSync} from "node:fs";
      import {writeFile,readFile,appendFile} from "fs/promises";
      writeFileSync("msg","🙂",{flag:"wx"});
      appendFileSync("msg","!");
      await appendFile("msg"," ok","utf8");
      console.log(await readFile("msg","utf-8"));
      for(const fail of [
        ()=>writeFile("msg","bad",{flag:"wx"}),
        ()=>writeFile("msg","bad",{flag:"invalid"}),
        ()=>Bun.write("msg",{}),
        ()=>Bun.write("msg\0bad","bad"),
        ()=>Bun.write("other/msg","bad",{createPath:false}),
        ()=>writeFile("other/msg","bad"),
        ()=>Bun.write("msg",Bun.file("missing"))
      ]){
        try{await fail();throw Error("unexpected success")}catch(e){
          if(e.message==="unexpected success")throw e;
        }
      }
      console.log(readFileSync("msg","utf8"),await Bun.file("other/msg").exists());
      await writeFile("msg",new Uint8Array([0,128,255]));
      console.log([...readFileSync("msg")].join(","));
      const first=await readFile("msg");
      first[0]=33;
      console.log((await readFile("msg"))[0]);
    `],{cwd:dir});
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    expect(p.stdout.toString()).toBe("🙂! ok\n🙂! ok false\n0,128,255\n0\n");
  }finally{rmSync(dir,{recursive:true,force:true})}
});

// Exhaustively checks 65,536 code units and their mixed-string variants on shared CI runners.
test("HTML escaping matches a scalar reference for every UTF-16 unit and SIMD boundary",()=>{
  const p=run("-e",`
    const entities=new Map([[38,"&amp;"],[60,"&lt;"],[62,"&gt;"],[34,"&quot;"],[39,"&#x27;"]]);
    function check(x){
      let expected="";
      for(let i=0;i<x.length;i++)expected+=entities.get(x.charCodeAt(i))??x[i];
      if(Bun.escapeHTML(x)!==expected)throw Error("escape mismatch at length "+x.length);
    }
    let all="";
    for(let c=0;c<65536;c++)all+=String.fromCharCode(c);
    check(all);
    check(all.slice(128));
    // Test the short scanner independently, including all low-bit aliases.
    for(let c=0;c<65536;c++){
      const unit=String.fromCharCode(c);
      check(unit);
      check("abc"+unit+"東");
    }
    // Exercise each possible match and false positive after clean SIMD blocks.
    for(const c of [33,34,35,38,39,40,48,60,61,62,63,0x122,0x13c,0xd800]){
      for(let lane=0;lane<64;lane++){
        check("a".repeat(64+lane)+String.fromCharCode(c)+"東".repeat(65-lane)+"&");
      }
    }
    // Digits and equals signs trigger the range filter without escaping.
    for(const start of [0,16,32,48,63,64,127]){
      const prefix="a".repeat(start)+"7"+"東".repeat(127-start);
      for(const suffix of ["","=","=".repeat(64),"0".repeat(129)]){
        check(prefix+suffix);
        for(const c of entities.keys())check(prefix+suffix+String.fromCharCode(c));
      }
    }
    // Compare the fixed buffer and growing vector paths across both cutoffs.
    for(const size of [15,16,17,31,32,33]){
      for(let pos=0;pos<size;pos++){
        for(const unit of entities.keys()){
          const prefix="東".repeat(pos);
          const suffix=String.fromCharCode(0xd800).repeat(size-pos-1);
          check(prefix+String.fromCharCode(unit)+suffix);
        }
      }
      check('"'.repeat(size));
    }
    for(const span of [1023,1024,1025,131073]){
      check("東".repeat(span)+"&".repeat(span));
      check("x".repeat(31)+"'".repeat(span));
      check("<>&"+"x".repeat(span)+"'".repeat(span));
      check("&"+"x".repeat(span)+"<".repeat(span));
    }
    for(let i=0;i<=129;i++){
      const prefix="x".repeat(i);
      check(prefix);
      for(const c of entities.keys()){
        const ch=String.fromCharCode(c);
        check(prefix+ch);
        check(prefix+ch+"東".repeat(129-i));
        check(ch.repeat(i));
      }
    }
    console.log("ok");
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toBe("ok\n");
}, 30_000);

test("HTML coercion and short scans match Bun across the native boundary",()=>{
  const script=String.raw`
    const escape=Bun.escapeHTML;
    const values=[undefined,null,0,-0,NaN,Infinity,123n,true,false,Symbol("x"),Object(Symbol("y")),
      {toString(){return "<&>"}},{[Symbol.toPrimitive](hint){return hint+"'" }},
      {toString(){throw new RangeError("custom")}}];
    for(const x of values){
      try {const y=escape(x);console.log(typeof y,y)}
      catch(e){console.log(e.name)}
    }
    const original=String.prototype.charCodeAt;
    let result;
    try {
      String.prototype.charCodeAt=()=>0;
      result=escape("x&");
    } finally {String.prototype.charCodeAt=original}
    console.log(result);
    try {
      Object.defineProperty(original,"call",{get(){throw Error("hook")},configurable:true});
      console.log(escape("\ud800<&") === "\ud800&lt;&amp;");
    } finally {delete original.call}
  `;
  const actual=run("-e",script);
  const expected=Bun.spawnSync(["bun","-e",script]);
  expect(expected.exitCode).toBe(0);
  expect(actual.exitCode).toBe(0);
  expect(actual.stdout.toString()).toBe(expected.stdout.toString());
});

test("resolution cache respects parents, cycles, reassigned exports and failed loads",()=>{
  const root=mkdtempSync(join(tmpdir(),"bbun-edges-"));
  try {
    for(const dir of ["one","two"]){
      mkdirSync(join(root,dir));
      writeFileSync(join(root,dir,"entry.cjs"),'module.exports=()=>require("./value")');
      writeFileSync(join(root,dir,"value.js"),"module.exports="+JSON.stringify(dir));
    }
    writeFileSync(join(root,"cycle.cjs"),`
      exports.state="partial";
      const peer=require("./peer.cjs");
      if(peer.seen!=="partial")throw Error("cycle");
      module.exports={state:"ready",replace(){module.exports=0}};
    `);
    writeFileSync(join(root,"peer.cjs"),`
      exports.read=()=>require("./cycle.cjs");
      exports.seen=exports.read().state;
    `);
    writeFileSync(join(root,"retry.cjs"),`
      if(!globalThis.retried){globalThis.retried=true;throw Error("first")}
      module.exports=42;
    `);
    const file=join(root,"main.cjs");
    writeFileSync(file,`
      const one=require("./one/entry.cjs"),two=require("./two/entry.cjs");
      console.log(one(),two(),one(),two());
      const cycle=require("./cycle.cjs"),peer=require("./peer.cjs");
      console.log(peer.seen,peer.read().state,cycle===peer.read());
      cycle.replace();
      console.log(peer.read(),require("./cycle.cjs"));
      try { require("./retry.cjs"); } catch(e) { console.log(e.message) }
      console.log(require("./retry.cjs"));
      try { require("./created.cjs"); } catch(e) {}
      require("node:fs").writeFileSync(__dirname+"/created.cjs","module.exports=7");
      console.log(require("./created.cjs"));
    `);
    const p=run(file);
    expect(p.stderr.toString()).toBe("");
    expect(p.stdout.toString()).toBe("one two one two\npartial ready true\n0 0\nfirst\n42\n7\n");
  } finally { rmSync(root,{recursive:true,force:true}) }
});

test("dynamic imports reuse live exports on repeated requests",()=>{
  const p=run("-e",`
    const path="./bench/fixtures/math.mjs";
    const a=await import(path);
    a.default();
    const b=await import(path);
    console.log(a===b,b.count);
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString()).toBe("true 1\n");
});

test("POSIX dirname handles slash runs, embedded NULs and UTF-16 like Bun",()=>{
  const script=String.raw`
    const {dirname}=require("node:path/posix");
    const out=[];
    for(const prefix of ["","/","//","///","////","./","../","a/","a//","a///","東京/","🙂/","a\0/","\ud800/","\udfff/"]){
      for(const file of ["",".","..",".env","a.ts","a/b","東","\0"]){
        for(const end of ["","/","///"])out.push(dirname(prefix+file+end));
      }
    }
    for(const invalid of [undefined,null,0,false,{},[],Symbol(),new String("file"),
        new String("a/b"),new Proxy(new String("a/b"),{}),
        Object.assign(new String("a/b"),{toString(){return "z/q"}})]){
      try {out.push(dirname(invalid))} catch(e) {out.push([e.name,e.code])}
    }
    console.log(JSON.stringify(out));
  `;
  const expected=Bun.spawnSync(["bun","-e",script]);
  const actual=run("-e",script);
  expect(expected.exitCode).toBe(0);
  expect(actual.exitCode).toBe(0);
  expect(JSON.parse(actual.stdout.toString())).toEqual(JSON.parse(expected.stdout.toString()));
});

test("suite waits for async test rejection and cleanup before the next case",()=>{
  const dir=mkdtempSync(join(tmpdir(),"bbun-async-"));
  try {
    const path=join(dir,"async.test.js");
    writeFileSync(path,`
      import {test,afterEach,expect} from "bun:test";
      let phase=0;
      afterEach(async()=>{await 0;phase++});
      test("delayed",async()=>{await Bun.sleep(1);phase=3;throw new Error("late error")});
      test("next",()=>expect(phase).toBe(4));
    `);
    const result=run("test",path);
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain("fail delayed");
    expect(result.stdout.toString()).toContain("pass next");
  } finally {rmSync(dir,{recursive:true,force:true})}
});

test("queued imports keep separate promises and resolve relative to their callers",()=>{
  const root=mkdtempSync(join(tmpdir(),"bbun-import-"));
  try {
    for(const dir of ["left","right"]){
      mkdirSync(join(root,dir));
      writeFileSync(join(root,dir,"entry.mjs"),'export function load(){return import("./dep.mjs")}');
      writeFileSync(join(root,dir,"dep.mjs"),`export const side="${dir}"`);
    }
    writeFileSync(join(root,"then.mjs"),'export function then(resolve){resolve(42)}');
    const file=join(root,"index.mjs");
    writeFileSync(file,`
      import {load as left} from "./left/entry.mjs";
      import {load as right} from "./right/entry.mjs";
      const a=left(), b=left(), c=right();
      const first=await a;
      console.log(await import("./then.mjs"),await import("./then.mjs"));
      console.log(a!==b,first===await b,first.side,(await c).side,first===await left());
    `);
    const p=run(file);
    expect(p.stderr.toString()).toBe("");
    expect(p.stdout.toString()).toBe("42 42\ntrue true left right true\n");
  } finally { rmSync(root,{recursive:true,force:true}) }
});
