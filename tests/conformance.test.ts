import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const binary = process.platform === "win32" ? "./bbun.exe" : "./bbun";
const cases = {
  "fromAsync reads the first item immediately and observes later mutations": `
    const items=[1,2,3], events=[];
    const result=Array.fromAsync(items,x=>{events.push(x);return x*2});
    items[0]=9;
    items[1]=5;
    items.push(4);
    console.log(events.length,(await result).join(),events.join());
    const obj={length:2,0:Promise.resolve(1),1:2};
    const copy=Array.fromAsync(obj);
    obj[1]=3;
    console.log((await copy).join());
  `,
  "generator loops suspend with live lexical bindings and resume control flow": `
    function* items(){
      for(let i=0;i<5;i++){
        if(i===1)continue;
        if(i===4)break;
        let n=yield ()=>i;
        while(n>0){yield i+n;n--}
      }
      let j=0;
      do {yield j++} while(j<2);
    }
    const it=items(), first=it.next().value;
    console.log(it.next(2).value,it.next().value,it.next().value(),it.next().value());
    console.log([...it].join(),first());
  `,
  "async generators suspend in nested blocks": `
    async function* seq(){for(let i=0;i<4;i++){if(i%2===0){yield Promise.resolve(i)}}}
    console.log((await Array.fromAsync(seq())).join());
  `,
  "groupBy retains object identity and supports symbol keys": `
    const key={}, symbol=Symbol("item");
    const groups=Object.groupBy([1,2,3],x=>x%2?symbol:"__proto__");
    console.log(Object.getPrototypeOf(groups)===null,groups[symbol].join(),groups.__proto__.join());
    const map=Map.groupBy([1,2,3],(x,i)=>i===1?NaN:key);
    console.log(map.get(key).join(),map.get(NaN).join());
  `,
  "getOwnPropertyDescriptors preserves accessors without calling them": `
    const key=Symbol("property");
    const obj={get x(){throw 1},[key]:3};
    Object.defineProperty(obj,"hidden",{value:42});
    const descriptors=Object.getOwnPropertyDescriptors(obj);
    console.log(descriptors[key].value,typeof descriptors.x.get,descriptors.hidden.enumerable)
  `,
  "fromAsync accepts async iterators, promises and array-like inputs": `
    async function* items(){yield 1;yield 2}
    console.log((await Array.fromAsync(items(),async (x,i)=>x+i)).join());
    console.log((await Array.fromAsync({0:Promise.resolve(5),length:1})).join());
    try {await Array.fromAsync([1],()=>{throw 7})}catch(e){console.log(e)}
  `,
  "Array.from interleaves next and mapping and closes on abrupt completion": `
    const log=[];
    const source={
      [Symbol.iterator](){return this},
      next(){log.push("next");return {value:1,done:log.length>6}},
      return(){log.push("close");return {}}
    };
    try { Array.from(source,(v,i)=>{log.push(i);if(i===1)throw 7;return v}) }
    catch(e){console.log(e,log.join())}
    console.log(Array.from(new ArrayBuffer(4)).length,Array.from.length);
  `,
  "descriptor defaults ignore inherited values and use SameValue": `
    const child=Object.create({x:7});
    Object.defineProperty(child,"x",{configurable:true});
    Object.defineProperty(child,"n",{value:NaN});
    Object.defineProperty(child,"n",{value:NaN});
    console.log(Object.hasOwn(child,"x"),child.x,child.n);
    Object.defineProperty(child,"z",{value:-0});
    console.log(Reflect.defineProperty(child,"z",{value:0}))
  `,
  "property keys use string hints and respect boxed values": `
    const keys={[new Boolean(true)]:2,[new Number(5)]:8};
    const prop={[Symbol.toPrimitive](hint){console.log(hint);return "true"}};
    console.log(keys[prop],keys[5],prop in keys);
    Object.defineProperty(keys,prop,{value:42});
    console.log(keys.true)
  `,
  "symbol keys preserve identity and stay out of string enumeration": `
    const first=Symbol("name"),second=Symbol("name"), shared=Symbol.for("shared");
    const obj={[first]:1,[second]:2,name:3,[Symbol.iterator]:4,"Symbol.iterator":5};
    const copy={...obj};
    console.log(typeof first,typeof Symbol.iterator,first===second,first.description,String(first));
    console.log(Object.keys(obj).join(),Object.getOwnPropertySymbols(obj).length,Reflect.ownKeys(obj).length);
    console.log(copy[first],copy[second],copy[Symbol.iterator],copy["Symbol.iterator"],JSON.stringify(copy));
    console.log(shared===Symbol.for("shared"),Symbol.keyFor(shared),Symbol.keyFor(first));
    console.log(Object(first).valueOf()===first,Object.prototype.toString.call(first))
  `,
  "promise resolution reads then once and schedules the invocation": `
    const order=[];
    const item={get then(){order.push("get");return function(resolve,reject){
      order.push("call");resolve(7);reject(8);throw new Error("late")
    }}};
    const pending=Promise.resolve(item);
    order.push("sync");
    console.log(await pending,order.join());
    const fresh=Promise.resolve(1);
    fresh.then=resolve=>resolve(9);
    console.log(await Promise.resolve().then(()=>fresh))
  `,
  "promise callbacks run in queue order": `
    const log=[];
    Promise.resolve(1).then(v=>{log.push(v);return 3}).then(v=>log.push(v));
    queueMicrotask(()=>log.push(2));
    log.push(0);
    setTimeout(()=>console.log(log.join()),0);
  `,
  "promise groups preserve positions and rejection reasons": `
    const pending=Promise.withResolvers();
    const combined=Promise.all([pending.promise,2]);
    pending.resolve(1);
    console.log((await combined).join());
    console.log(await Promise.any([Promise.reject(1),Promise.resolve(2)]));
    console.log(await Promise.race([Promise.resolve("first"),Promise.resolve("second")]));
    const outcomes=await Promise.allSettled([3,Promise.reject("bad")]);
    console.log(outcomes[0].status,outcomes[0].value,outcomes[1].status,outcomes[1].reason);
    try{await Promise.any([Promise.reject(4)])}catch(e){console.log(e.name,e.errors.join())}
  `,
  "promise subclass capabilities": `
    class P extends Promise {}
    const pair=P.withResolvers();
    pair.resolve(8);
    console.log(pair.promise instanceof P, pair.promise.constructor===P, await pair.promise);
    console.log(await P.resolve(6))
  `,
  "promise identity, nested resolution and rejection values": `
    const p=Promise.resolve(2);
    console.log(typeof Promise,typeof p.then,p instanceof Promise,Promise.resolve(p)===p);
    const token={};
    const failed=new Promise(()=>{throw token});
    console.log(await failed.catch(e=>e===token));
    async function f(){return null.x}
    console.log(await f().catch(e=>e instanceof TypeError));
    const pair=Promise.withResolvers();
    pair.resolve(Promise.resolve(3)); pair.reject(4);
    console.log(await pair.promise);
  `,
  "code points and lone surrogate units": `
    console.log(String.fromCodePoint(65,0x1f600),String.fromCharCode(-1).charCodeAt(0));
    console.log(String.fromCodePoint(0xd800).charCodeAt(0));
    try{String.fromCodePoint(0x110000)}catch(e){console.log(e.name)}
  `,
  "Unicode escapes, nested rest bindings and custom iterables": String.raw`
    const \u{3c0}=3;
    function read(...[first,...[second]]) {return first+second}
    const values = { *[Symbol.iterator]() { yield π; yield 9 } };
    const [a, ...[b]] = values;
    console.log(read(a,b),new Uint16Array(values).join())
  `,
  "lazy iterator transformations close the source": `
    let reads=0, closed=0;
    class Source extends Iterator {
      next() { return {value: ++reads,done:false} }
      return() { closed++; return {done:true} }
    }
    const seq = new Source().drop(1).filter(n=>n%2===0).map((n,i)=>n+i).take(3);
    console.log(reads,seq.toArray().join(),reads,closed);
    console.log(Iterator.from([1,2]).flatMap(n=>[n,n]).reduce((a,b)=>a+b));
  `,
  "yield delegation stays lazy and forwards return": `
    let calls=0;
    const values = { [Symbol.iterator]() { return this },
      next(){return {value:++calls,done:false}},
      return(v){return {value:v+1,done:true}} };
    function* g(){yield* values}
    const it=g();
    console.log(it.next().value,it.return(8).value,calls,it.next().done)
  `,
  "reflection, integrity levels and inherited accessors": `
    const p={get x(){return this.y}, set x(v){this.y=v}};
    const child=Object.create(p);
    console.log(Reflect.set(p,"x",5,child),Reflect.get(p,"x",child),Reflect.has(child,"x"));
    console.log(Reflect.apply((a,b)=>a+b,null,[3,4]));
    function Box(v){this.v=v}
    console.log(Reflect.construct(Box,[6]).v);
    Object.seal(child);
    console.log(Object.isSealed(child),Reflect.deleteProperty(child,"y"),Reflect.set(child,"z",7));
    Object.freeze(child);
    console.log(Object.isFrozen(child),Reflect.set(child,"y",8),child.y)
  `,
  "object coercion uses hints in evaluation order": `
    const a = { [Symbol.toPrimitive](hint){console.log(hint);return 4} };
    const b = { valueOf(){return 5} };
    console.log(a+b,a*b,a==4,b===b)
  `,
  "large integers retain precision and signed widths": `
    const x = 0xFFFF_FFFF_FFFF_FFFFn;
    console.log(typeof x, String(x + 2n), String(BigInt.asIntN(64, x)), (2n**100n).toString(16));
    try { x + 1 } catch (err) { console.log(err.name) }
    try { JSON.stringify(x) } catch (err) { console.log(err.name) }
  `,
  "class fields have per-instance private storage": `
    class Counter {
      #n = 0;
      static calls = 0;
      static { this.calls++ }
      #increment() { return ++this.#n }
      increment() { Counter.calls++; return this.#increment() }
      has(other) { return #n in other }
    }
    const a = new Counter(), b = new Counter();
    console.log(a.increment(), a.increment(), b.increment(), a.has(b), a.has({}), Counter.calls);
    try { a.increment.call({}) } catch (e) { console.log(e.name) }
  `,
  "accessors and descriptors": `
    const obj = { get n(){ return this.v }, set n(x){ this.v = x + 1 } };
    obj.n = 7;
    Object.defineProperty(obj, "hidden", { value: 5 });
    console.log(obj.n, obj.hidden, Object.keys(obj).join(), Object.getOwnPropertyDescriptor(obj,"hidden").writable)
  `,
  "suspended generators and iterator closing": `
    let seen=0;
    function* g(){seen++;const x=yield 3;yield* [x,5];return 6}
    const it=g();console.log(seen,it.next().value,seen,it.next(4).value,it.next().value,it.next().done);
    const custom = { [Symbol.iterator]() { return {
      next(){return {done:false,value:9}}, return(){seen++;return {}}
    } } };
    for(const item of custom){console.log(item);break}
    console.log(seen)
  `,
  "async iteration over promises": `
    async function sum(){
      let n=0;
      for await (const [x,y=2] of [Promise.resolve([3]),[1,4]]) n+=x+y;
      return n
    }
    console.log(await sum())
  `,
  "dynamic evaluation and strict receivers": `
    function f(){const x=5;return eval("x+2")}
    function strict(){"use strict";return this}
    console.log(f(),new Function("x","return x*3")(4),typeof strict())
  `,
  "regular expression captures and lastIndex": `
    const r=/a(b+)/gi;const m=r.exec("zAbb");
    console.log(m.index,m[0],m[1],r.lastIndex,r.test("zAbb"),r.lastIndex,/['/]/.test("'"))
  `,
  "typed conversions and dates": `
    const a = new Int8Array([255,128,0]);a[2]=257;
    console.log(a.join(),a.byteLength,new Uint8ClampedArray([1.5,2.5,300]).join());
    console.log(String(new BigInt64Array([0xffffffffffffffffn])[0]));
    console.log(new Date(-1).toISOString(),new Date(Date.UTC(2024,1,29)).toISOString())
  `,
  "numeric prefixes and math": `
    console.log(parseInt(" -0x10z"),Number.parseInt("1012",2),parseFloat("+2.5e-1px"),Math.imul(-1,2),Math.clz32(1),Math.hypot(3,4))
  `,
};

for (const [label, source] of Object.entries(cases)) {
  test(label, () => {
    const expected = Bun.spawnSync(["bun", "-e", source]);
    const actual = Bun.spawnSync([binary, "-e", source], { timeout: 5000 });
    expect(expected.exitCode).toBe(0);
    expect(actual.stderr.toString()).toBe("");
    expect(actual.exitCode).toBe(0);
    expect(actual.stdout.toString()).toBe(expected.stdout.toString());
  });
}

test("Test262 host separates harness, parse and runtime failures", () => {
  const dir = mkdtempSync(join(tmpdir(), "bbun-phases-"));
  const script = join(dir,"test.js"), harness = join(dir,"harness.js");
  function run(code: string, helper: string, phase = "run") {
    writeFileSync(script, code);
    writeFileSync(harness, helper);
    const result = Bun.spawnSync([binary,"--test262",script,"strict",harness,phase]);
    expect(result.exitCode).toBe(1);
    return result.stderr.toString();
  }
  try {
    for (const code of [String.raw`let st\u0061tic=1`, "class A { x(){return this.#missing} }",
      "function f([x]){'use strict'}", "let a;let a", "const [a,...b,c]=[]"]) {
      expect(run(code, "", "parse")).toStartWith("parse SyntaxError");
    }
    for (const pattern of ["/(?i-i:x)/", "/(?ss:x)/", "/(?g:x)/", String.raw`/\p{ascii}/u`,
      String.raw`/\P{RGI_Emoji}/v`, String.raw`/\p{ASCII=True}/u`]) {
      expect(run(pattern, "", "parse")).toStartWith("parse SyntaxError");
    }
    expect(run("let =", "", "parse")).toStartWith("parse SyntaxError");
    expect(run("let a=1;", "throw new TypeError()")).toStartWith("harness TypeError");
    expect(run("throw new TypeError()", "")).toStartWith("runtime TypeError");
    expect(run("missing=1", "")).toStartWith("runtime ReferenceError");
  } finally {
    rmSync(dir, {recursive:true,force:true});
  }
});

test("bundles preserve catch bindings, computed keys and nested rest targets", () => {
  const dir = mkdtempSync(join(tmpdir(), "bbun-patterns-"));
  const input = join(dir,"input.js"), output = join(dir,"bundle.js");
  writeFileSync(input, `
    const key="values", target={};
    try { throw {values:[1,2,3]} }
    catch ({[key]:[head,...[second,third]]}) {
      [target.a,target.b]=[head,second+third];
    }
    console.log(target.a,target.b);
  `);
  try {
    const build = Bun.spawnSync([binary,"build","--outfile",output,input]);
    expect(build.stderr.toString()).toBe("");
    expect(build.exitCode).toBe(0);
    for (const file of [input,output]) {
      for (const bin of ["bun",binary]) {
        const result = Bun.spawnSync([bin,file], {timeout:5000});
        expect(result.stderr.toString()).toBe("");
        expect(result.exitCode).toBe(0);
        expect(result.stdout.toString().trim()).toBe("1 5");
      }
    }
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});

test("Test262 runner classifies isolated scenarios and keeps failures visible", () => {
  const root = mkdtempSync(join(tmpdir(),"bbun-test262-"));
  const report = join(root,"report.jsonl");
  const fixture = (file:string, meta:string, source:string) =>
    writeFileSync(join(root,"test",file+".js"),"/*---\n"+meta+"\n---*/\n"+source);
  try {
    mkdirSync(join(root,"test"));
    mkdirSync(join(root,"harness"));
    for (const name of ["sta","assert","doneprintHandle"]) {
      writeFileSync(join(root,"harness",name+".js"),"");
    }
    writeFileSync(join(root,"harness","broken.js"),"throw new TypeError();");
    fixture("both","flags: []","let isolated=1;");
    fixture("parse","flags: [onlyStrict]\nnegative: {phase: parse, type: SyntaxError}","let =");
    fixture("custom","flags: [noStrict]\nnegative: {phase: runtime, type: CustomError}","function CustomError(){};throw new CustomError()");
    fixture("runtime","flags: [noStrict]\nnegative: {phase: runtime, type: TypeError}","throw new TypeError()");
    fixture("phase","flags: [onlyStrict]\nnegative: {phase: runtime, type: SyntaxError}","let =");
    fixture("missing","flags: [module]\nnegative: {phase: runtime, type: TypeError}","0");
    fixture("harness","flags: [noStrict]\nincludes: [broken.js]\nnegative: {phase: runtime, type: TypeError}","0");
    fixture("async","flags: [async, noStrict]","0");
    fixture("raw-module","flags: [module, raw]\nincludes: [broken.js]","0");
    fixture("skip_FIXTURE","flags: []","throw 1");
    const run=Bun.spawnSync(["bun",resolve("tools/test262.ts")],{
      cwd:root, env:{...process.env,TEST262:root,REPORT:report,BBUN:resolve(binary),JOBS:"2",TIMEOUT:"3000",RESUME:""},
      timeout:10000,
    });
    expect(run.stderr.toString()).toBe("");
    expect(run.exitCode).toBe(1);
    const rows=readFileSync(report,"utf8").trim().split("\n").map(line=>JSON.parse(line));
    expect(rows.map(r=>[r.file,r.mode,r.status].join(" ")).sort()).toEqual([
      "async.js sloppy async","both.js sloppy pass","both.js strict pass",
      "custom.js sloppy pass","harness.js sloppy harness","missing.js module missing-error","parse.js strict pass",
      "phase.js strict parse","raw-module.js module pass","runtime.js sloppy pass",
    ]);
    const partial=join(root,"partial.jsonl");
    const saved=rows.slice(0,2).map(row=>JSON.stringify(row)).join("\n")+"\n{";
    writeFileSync(partial,saved);
    const resumed=Bun.spawnSync(["bun",resolve("tools/test262.ts")],{
      cwd:root, env:{...process.env,TEST262:root,REPORT:report,BBUN:resolve(binary),JOBS:"1",TIMEOUT:"3000",RESUME:partial},
      timeout:10000,
    });
    expect(resumed.exitCode).toBe(1);
    expect(readFileSync(partial,"utf8")).toBe(saved);
    const after=readFileSync(report,"utf8").trim().split("\n").sort();
    expect(after).toEqual(rows.map(row=>JSON.stringify(row)).sort());
  } finally {
    rmSync(root,{recursive:true,force:true});
  }
});
