import {expect,test} from "bun:test";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

function run(code:string){
  const dir=mkdtempSync(join(tmpdir(),"bbun-module-"));
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  try{
    writeFileSync(join(dir,"dep.mjs"),'export default async function named(){return 5};export {named as "an alias"};');
    writeFileSync(join(dir,"anon.mjs"),'export default function*(){yield 8}');
    writeFileSync(join(dir,"data.json"),'{"key":1}');
    writeFileSync(join(dir,"raw.bin"),new Uint8Array([0,255,128,7]));
    writeFileSync(join(dir,"lazy.mjs"),"globalThis.count++;export const x=1;");
    writeFileSync(join(dir,"a.mjs"),'export * from "./b.mjs"');
    writeFileSync(join(dir,"b.mjs"),'export {y as x} from "./a.mjs";export let y=7;export function inc(){y++}');
    writeFileSync(join(dir,"c.mjs"),'import {x} from "./a.mjs";export {x}');
    writeFileSync(join(dir,"slow.mjs"),'globalThis.trace=["start"]; await 0; trace.push("resume");export const n=8');
    writeFileSync(join(dir,"sibling.mjs"),'trace.push("sibling")');
    writeFileSync(join(dir,"wait.mjs"),'await new Promise(r=>globalThis.finish=r); export const done=true');
    writeFileSync(join(dir,"reject.mjs"),'await Promise.reject(new RangeError("failed"))');
    writeFileSync(join(dir,"stars.mjs"),'export * from "./cycle.mjs";export * from "./leaf.mjs"');
    writeFileSync(join(dir,"cycle.mjs"),'export {value} from "./stars.mjs"');
    writeFileSync(join(dir,"leaf.mjs"),'export let value=17');
    writeFileSync(join(dir,"deferred.mjs"),'import "./slow.mjs";trace.push("read");export let x=3');
    writeFileSync(join(dir,"blocked.mjs"),'import "./side.mjs";import "./entry.mjs"');
    writeFileSync(join(dir,"side.mjs"),'globalThis.touched=true');
    writeFileSync(join(dir,"root.mjs"),'import "./member.mjs"; await 0;throw globalThis.failure');
    writeFileSync(join(dir,"member.mjs"),'import "./root.mjs";await 0;export let x=1');
    writeFileSync(join(dir,"nested.mjs"),'import defer * as ns from "./slow.mjs";export let n=ns.n');
    writeFileSync(join(dir,"top.mjs"),'import "./bottom.mjs"; await 0;trace.push("top")');
    writeFileSync(join(dir,"bottom.mjs"),'import "./top.mjs";globalThis.trace=["bottom"];await 0');
    writeFileSync(join(dir,"consumer.mjs"),'import "./bottom.mjs";trace.push("consumer")');
    writeFileSync(join(dir,"entry.mjs"),code);
    return Bun.spawnSync([bin,join(dir,"entry.mjs")],{timeout:4000});
  }finally{rmSync(dir,{recursive:true,force:true})}
}
test("named default exports retain their binding, quoted exports and anonymous generators work",()=>{
  const p=run(`import fn,{"an alias" as aliased} from "./dep.mjs" with {};
    import gen from "./anon.mjs";console.log(fn===aliased,fn.name,await fn(),gen.name,gen().next().value);`);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("true named 5 default 8");
});
test("module declarations are top-level and import attributes have unique keys and string values",()=>{
  for(const code of ['if(false){export const x=1}','function f(){import "./dep.mjs"}',
    'import "./dep.mjs" with {type:"json", "type":"json"}','import "./dep.mjs" with {type:42}']){
    expect(run(code).exitCode,code).not.toBe(0);
  }
});
test("import.meta is a per-module ordinary object and eval cannot access it",()=>{
  const p=run(`
    const m=import.meta;m.x=4;
    console.log(typeof m,m===import.meta,Object.getPrototypeOf(m)===null,import.meta.x);
    try{new import.meta()}catch(e){console.log(e.name)}
    try{eval("import.meta")}catch(e){console.log(e.name)}
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["object true true 4","TypeError","SyntaxError"]);
});
test("import.meta cannot be the target of a destructuring assignment or update",()=>{
  for(const code of ["[import.meta]=[1]","import.meta++","import.meta=1"]){
    expect(run(code).exitCode,code).not.toBe(0);
  }
});
test("each exported binding stays live across patterns and declaration lists",()=>{
  const p=run(`import * as ns from "./entry.mjs";
    export let {a,b:[c]}={a:1,b:[2]},d=3;
    export var e=4,f=5;
    a++;c++;d++;e++;f++;
    console.log(ns.a,ns.c,ns.d,ns.e,ns.f,Object.keys(ns).join(","));`);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("2 3 4 5 6 a,c,d,e,f");
  expect(run("export var a,b; export {b};").exitCode).not.toBe(0);
});
test("only well-formed string export names are allowed and local bindings must be identifiers",()=>{
  for(const code of [String.raw`const a=1;export {a as "\uD800"}`, 'const a=1;export {"a" as x}',String.raw`import {"\uDFFF" as x} from "./dep.mjs"`]){
    expect(run(code).exitCode,code).not.toBe(0);
  }
  expect(run(String.raw`const a=1;export {a as "\uD83D\uDE00"}`).exitCode).toBe(0);
});
test("text, JSON and immutable byte imports cache each type separately",()=>{
  const p=run(`
    import text from "./data.json" with {type:"text"};
    import * as data from "./data.json" with {type:"json"};
    import bytes from "./raw.bin" with {type:"bytes"};
    const again=await import("./data.json",{with:{type:"json"}});
    console.log(text,Object.keys(data).join(","),data===again,data.default===again.default);
    console.log(bytes.join(","),bytes.buffer.immutable,bytes instanceof Uint8Array);
    try{bytes.buffer.transfer()}catch(e){console.log(e.name)}
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe('{"key":1} default true true\n0,255,128,7 true true\nTypeError');
  expect(run('import {key} from "./data.json" with {type:"json"};').exitCode).not.toBe(0);
});
test("scripts honor Unicode comment terminators and modules reject HTML comments",()=>{
  for (const breakChar of ["\n","\r","\u2028","\u2029"]){
    const p=run("let x=1;// comment"+breakChar+"x++/*"+breakChar+"*/console.log(x)");
    expect(p.stdout.toString().trim()).toBe("2");
  }
  const p=run(`console.log(eval("1;<!-- ignore\\n2;\\n --> skip\\n3")); `);
  expect(p.stdout.toString().trim()).toBe("3");
  for(const code of ['<!--ignore\\nexport const x=1','--> skip\\nexport const x=1','const x={this}','const x={case}']){
    expect(run(code.replace('\\n','\n')).exitCode,code).not.toBe(0);
  }
});
test("reserved words are property names but cannot be assignment identifiers",()=>{
  for(const key of ["case","catch","default","else","finally","in","instanceof"]){
    expect(run(key+"=1").exitCode,key).not.toBe(0);
    expect(run("const o={"+key+":1};o."+key+"=2").exitCode,key).toBe(0);
  }
});

test("await starts a regexp operand and cannot cross a synchronous function boundary",()=>{
  const p=run('console.log((await /ok/).test("ok"))');
  expect(p.stdout.toString().trim()).toBe("true");
  for(const code of ["function f(){await 1}","function f(x=await 1){}",'import * a\\u0073 x from "./dep.mjs"', 'import x fr\\u006fm "./dep.mjs"']){
    expect(run(code).exitCode,code).not.toBe(0);
  }
});
test("deferred namespaces reject reentry while the target module evaluates",()=>{
  const p=run('import defer * as self from "./entry.mjs";export const x=3;try{console.log(self.x)}catch(e){console.log(e.name)}');
  expect(p.stdout.toString().trim()).toBe("TypeError");
});

for(const operation of [
  'const o={getValue(){return super.x}};Object.setPrototypeOf(o,ns);console.log(o.getValue())',
  'class A{constructor(){return ns}}class B extends A{x=3}try{new B()}catch(e){console.log(count)}',
  'class A{constructor(){return ns}}class B extends A{constructor(){super();super.x=3}}try{new B()}catch(e){console.log(count)}',
])test("deferred namespace access through "+operation,()=>{
  const p=run('import defer * as ns from "./lazy.mjs";globalThis.count=0;'+operation+';console.log(count)');
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("1\n1");
});

test("namespace reads and descriptor queries respect uninitialized live bindings",()=>{
  const p=run(`
    import * as ns from "./entry.mjs";
    console.log("value" in ns,Reflect.ownKeys(ns).includes("value"));
    for(const read of [()=>ns.value,()=>Object.keys(ns),()=>Object.hasOwn(ns,"value"),()=>Object.getOwnPropertyDescriptor(ns,"value"),()=>{for(const key in ns){}}]){
      try{read()}catch(e){console.log(e.name)}
    }
    export let value=1;
    console.log(ns.value);
    try{Object.freeze(ns)}catch(e){console.log(e.name)}
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["true true",...Array(5).fill("ReferenceError"),"1","TypeError"]);
});

test("direct assignment to a deferred namespace fails without evaluation",()=>{
  const p=run('import defer * as ns from "./lazy.mjs";globalThis.count=0;try{ns.x=3}catch(e){console.log(e.name,count)}');
  expect(p.stdout.toString().trim()).toBe("TypeError 0");
});

test("star cycles resolve live bindings and multiple paths to one export stay unambiguous",()=>{
  const p=run(`
    export * from "./a.mjs";
    export * from "./c.mjs";
    import {x,inc} from "./entry.mjs";
    console.log(x);inc();console.log(x)
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("7\n8");
});

test("anonymous default declarations are hoisted without replacing their identity",()=>{
  const p=run(`
    import f from "./entry.mjs";
    const saved=f; console.log(f.name,f());
    export default function(){return 42}
    console.log(saved===f)
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("default 42\ntrue");
});

test("dynamic import filters absent and nonenumerable proxy attributes",()=>{
  const p=run(`
    const attrs=new Proxy({},{ownKeys(){return ["hidden","missing"]},getOwnPropertyDescriptor(t,k){return k==="hidden"?{configurable:true}:undefined},get(){throw Error("unexpected read")}});
    import("./dep.mjs",{with:attrs}).then(m=>console.log(m.default.name),e=>console.log(e.name))
  `);
  expect(p.stdout.toString().trim()).toBe("named")
});

test("source-phase imports parse independently of module source availability",()=>{
  const p=run('import source mod from "./dep.mjs"');
  expect(p.exitCode).not.toBe(0);
  expect(p.stderr.toString()).toContain("No source representation")
});

test("a quoted star names one export",()=>{
  const p=run('var x="named";export {x as "*"};import {"*" as y} from "./entry.mjs";console.log(y)');
  expect(p.stdout.toString().trim()).toBe("named")
});
test("top-level await suspends one module while sibling dependencies run",()=>{
  const p=run(`import {n} from "./slow.mjs";import "./sibling.mjs";
    console.log(trace.join(),n);
    Promise.resolve().then(()=>console.log("a")).then(()=>console.log("c"));
    await 1;console.log("b");await 2;console.log("d")`);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("start,sibling,resume 8\na\nb\nc\nd");
});
test("dynamic imports share pending evaluation and preserve rejection identity",()=>{
  const p=run(`const first=import("./wait.mjs");await 0;
    const second=import("./wait.mjs");await 0;finish();
    console.log((await first)===(await second),(await second).done);
    let err;try{await import("./reject.mjs")}catch(e){err=e}
    try{await import("./reject.mjs")}catch(e){console.log(err===e,e.name)}`);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("true true\ntrue RangeError");
});
test("a circular star export resolves through a later sibling",()=>{
  const p=run('import {value} from "./stars.mjs";console.log(value)');
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("17");
});
test("deferred import waits for async descendants and delays its own effects",()=>{
  const p=run('import defer * as ns from "./deferred.mjs"; console.log(trace.join(),ns.x,trace.join())');
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("start,resume 3 start,resume,read");
});
test("deferred evaluation checks every dependency before running side effects",()=>{
  const p=run('import defer * as ns from "./blocked.mjs";try{ns.x}catch(e){console.log(e.name,globalThis.touched)}');
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("TypeError undefined");
});
test("dynamic imports of a completed cycle member reject with the cycle root",()=>{
  const p=run(`globalThis.failure=new Error("root");
    for(const name of ["root","member"]){
      try{await import("./"+name+".mjs")}catch(e){console.log(e===failure)}
    }`);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("true\ntrue");
});
test("nested deferred imports can read already completed async dependencies synchronously",()=>{
  const p=run('import defer * as ns from "./nested.mjs";console.log(ns.n)');
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("8");
});
test("a static consumer waits for the cycle root even when importing a finished leaf",()=>{
  const p=run('import "./top.mjs";import "./consumer.mjs";console.log(trace.join())');
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("bottom,top,consumer");
});
