import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("iterator cleanup rejects reentry and wrappers look up return on each call",()=>{
  check(`const src={next(){return {value:1}},return(){try{h.next()}catch(e){console.log(e.name)}return {}}};
    const h=Iterator.from(src).take(2);h.next();h.return();
    const wrap=Iterator.from(src);wrap.return();src.return=()=>({done:true,value:42});
    console.log(wrap.return().value)`,["TypeError","42"]);
});
test("includes skips a validated number of values and closes on invalid arguments",()=>{
  check(`console.log([1,2,3].values().includes(1,1),[1,2,3].values().includes(2,1));
    for (const n of [-1,1.2,"1",-Infinity]) {
      const it={return(){console.log("closed");return {}}};
      try{Iterator.prototype.includes.call(it,1,n)}catch(e){console.log(e.name)}
    }`,["false true","closed","RangeError","closed","TypeError","closed","TypeError","closed","RangeError"]);
});
test("closing a fresh helper marks it complete before calling return",()=>{
  check(`const src={next(){throw 7},return(){console.log(h.next().done,h.return().done);return {}}};
    const h=Iterator.prototype.map.call(src,x=>x);
    console.log(h.return().done);
    const it=[1,2].values().take(1);
    console.log(Object.getPrototypeOf(it).next===it.next, it[Symbol.toStringTag]);
    console.log(Iterator.from("ab").toArray().join());
  `,["true true","true","true Iterator Helper","a,b"]);
});
test("iterator disposal ignores return values and accessors allow shadowing on descendants",()=>{
  check(`const base=Iterator.prototype,o=Object.create(base);
    o.return=()=>{console.log("close");return 1};
    console.log(o[Symbol.dispose]());
    o.constructor=4;o[Symbol.toStringTag]="Custom";
    console.log(o.constructor,o[Symbol.toStringTag],base.constructor===Iterator);
    try{base.constructor=3}catch(e){console.log(e.name)}
  `,["close","undefined","4 Custom true","TypeError"]);
});
test("drop skips values without invoking getters",()=>{
  check(`let n=0;const i={next(){return ++n===1?{get value(){throw 1}}:{value:n}}};
    console.log(Iterator.prototype.drop.call(i,1).next().value);
    try{Iterator.prototype.take.call(i,2**53)}catch(e){console.log(e.name)}
  `,["2","RangeError"]);
});
test("iterator methods check size first, respect primitive getters and reject new",()=>{
  check(`
    try{Iterator.prototype.windows.call({},0,"bad")}catch(e){console.log(e.name)}
    try{new class extends Iterator {}.drop(0)}catch(e){console.log(e.name)}
    const orig=String.prototype[Symbol.iterator];
    Object.defineProperty(String.prototype,Symbol.iterator,{get(){"use strict";console.log(typeof this);return orig}});
    Iterator.from("");
  `,["RangeError","TypeError","string"]);
});
test("async iterator disposal awaits return and turns abrupt completion into rejection",()=>{
  check(`const proto=Object.getPrototypeOf(Object.getPrototypeOf(async function*(){}.prototype));
    const dispose=proto[Symbol.asyncDispose];
    console.log(dispose.name,dispose.length,proto[Symbol.asyncIterator].name);
    console.log(await dispose.call({return(){return Promise.resolve(42)}}));
    for(const obj of [{get return(){throw 1}},{return(){throw 2}},{return(){return Promise.reject(3)}}]){
      const p=dispose.call(obj);try{await p}catch(e){console.log(e)}
    }`,["[Symbol.asyncDispose] 0 [Symbol.asyncIterator]","undefined","1","2","3"]);
});
test("dynamic constructors coerce parameters and bodies in order",()=>{
  check(`for(const C of [Function,(function*(){}).constructor,(async function(){}).constructor]){
    const log=[];
    try{new C({toString(){log.push("param");return "a"}},{toString(){log.push("body");throw 7}})}catch(e){console.log(log.join(","),e)}
  }`,Array(3).fill("param,body 7"));
});
test("sloppy calls box primitive receivers and strict functions preserve them",()=>{
  check(`const f=Function("this.flag=true;return this");
    for(const x of [1,false,"a",1n,Symbol()]){
      const o=f.call(x);console.log(typeof o,o.flag,o.valueOf()===x);
    }
    console.log(Function("'use strict';return this").call(1)===1)`,[...Array(5).fill("object true true"),"true"]);
});
test("iterator helpers and wrappers enforce separate receiver brands",()=>{
  check(`
    const h=[1].values().map(x=>x), w=Iterator.from({next(){return {done:true}}});
    for(const [proto,other] of [[h,w],[w,h]]){
      for(const key of ["next","return"]){
        for(const obj of [other,(function*(){})(),[].values()]){
          try{proto[key].call(obj)}catch(e){console.log(e.name)}
        }
      }
    }`,Array(12).fill("TypeError"));
});
