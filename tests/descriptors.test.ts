import { test, expect } from "bun:test";

const cases={
  "global getters count as own descriptors":`
    Object.defineProperty(globalThis,"ownExample",{get(){return 42},enumerable:true,configurable:true});
    console.log(Object.hasOwn(globalThis,"ownExample"),globalThis.ownExample);
    delete globalThis.ownExample;`,
  "literal prototype setters differ from computed and shorthand keys":`
    const proto={x:7},__proto__=4;
    const a={__proto__:proto},b={["__proto__"]:proto},c={__proto__};
    console.log(a.x,Object.hasOwn(a,"__proto__"),Object.hasOwn(b,"__proto__"),c.__proto__);
    console.log(Object.getPrototypeOf({__proto__:null})===null);`,
  "object methods retain their home object while super uses the active receiver":`
    const proto={get x(){return this.y},set x(v){this.y=v},m(){return this.y}};
    const a={__proto__:proto,y:4,get val(){return super.x},read(){return super.m()},write(v){super.x=v}};
    console.log(a.val,a.read(),a.read.call({y:7}));
    a.write(9);console.log(a.val,proto.y);
    console.log(a.read.name,Object.getOwnPropertyDescriptor(a,"val").get.name);
    try{new a.read()}catch(e){console.log(e.name)}`,
  "a later literal field replaces an accessor without calling its setter":`
    const a={get x(){return 1},x:2};
    console.log(a.x,Object.keys(a).join());`,
  "legacy accessors define enumerable properties and walk inherited descriptors":`
    const a={},o=Object.create(a);
    const get=function(){return this.x};
    a.__defineGetter__("n",get);
    a.__defineSetter__("n",function(v){this.x=v});
    o.n=4;console.log(o.n,o.__lookupGetter__("n")===get,typeof o.__lookupSetter__("n"),Object.keys(a).join());
    Object.defineProperty(o,"n",{value:5});
    console.log(o.__lookupGetter__("n"),o.__lookupSetter__("n"));`,
  "legacy prototype accessors support proxies, null and cycle checks":`
    const a={},b={}; a.__proto__=b;
    console.log(Object.getPrototypeOf(a)===b,a.__proto__===b);
    try{b.__proto__=a}catch(e){console.log(e.name)}
    const p=new Proxy(a,{getPrototypeOf(){return null}});
    console.log(p.__proto__,Object.prototype.__proto__);
    a.__proto__=null;console.log(Object.getPrototypeOf(a));`,
  "prototype methods box primitives and respect proxy descriptor traps":`
    console.log(Object.getPrototypeOf(3)===Number.prototype,typeof Object.prototype.valueOf.call(false));
    const p=new Proxy({a:3},{getOwnPropertyDescriptor(t,k){console.log(k);return Object.getOwnPropertyDescriptor(t,k)}});
    console.log(p.propertyIsEnumerable("a"),p.hasOwnProperty("a"));
    console.log(Object.prototype.isPrototypeOf.call(null,3));`,
  "array length coerces twice and rejects inconsistent numeric results":`
    const a=[1,2,3];let calls=0;
    Object.defineProperty(a,"length",{value:{valueOf(){calls++;return 2}}});
    console.log(calls,a.length);
    try{a.length={valueOf(){return ++calls}}}catch(e){console.log(e.name,a.length)}`,
  "array truncation stops at nonconfigurable indices and locks length on failure":`
    const a=[0,1,2,3];
    Object.defineProperty(a,"1",{configurable:false});
    Object.defineProperty(a,"2",{configurable:true,get(){return 4}});
    try{Object.defineProperty(a,"length",{value:0,writable:false})}catch(e){console.log(e.name)}
    console.log(a.length,2 in a,3 in a,Object.getOwnPropertyDescriptor(a,"length").writable);
    console.log(Reflect.set(a,"4",9),a.length);`,
  "assigning array length reports failure without removing protected elements":`
    const a=[1,2,3];Object.defineProperty(a,"1",{configurable:false});
    console.log(Reflect.set(a,"length",0),a.length,1 in a,2 in a);`,
  "create applies inherited descriptor fields, symbols and getter receivers":`
    const proto={answer:40},desc=Object.create({value:2,enumerable:true}),sym=Symbol();
    const o=Object.create(proto,{n:desc,sum:{get(){return this.answer+this.n}},[sym]:{value:7}});
    console.log(o.n,o.sum,o[sym],Object.keys(o).join(),Object.getPrototypeOf(o)===proto);
    console.log(Object.getOwnPropertyDescriptor(o,"n").writable);
    try{Object.create(null,null)}catch(e){console.log(e.name)}`,
  "defineProperties validates all descriptors before making changes":`
    const o={};
    try{Object.defineProperties(o,{a:{value:1},b:{get:2}})}catch(e){console.log(e.name,Object.hasOwn(o,"a"))}
    const specs={a:{value:1},get b(){console.log("a" in o);return {value:2}}};
    Object.defineProperties(o,specs);console.log(o.a,o.b);`,
  "descriptor getters can remove later keys from a proxy":`
    const d={get a(){delete d.b;return {value:9}},b:{value:8}};
    const p=new Proxy(d,{ownKeys(o){return ["a","b"]},getOwnPropertyDescriptor(o,k){console.log(k);return Object.getOwnPropertyDescriptor(o,k)}});
    const obj=Object.create(null,p);console.log(obj.a,"b" in obj);`,
  "defineProperty converts a proxied descriptor using has and get":`
    const d=new Proxy({value:3},{has(t,k){console.log("has",k);return k in t},get(t,k){console.log("get",k);return t[k]}});
    console.log(Object.defineProperty({},"x",d).x);`,
};
for(const [name,source] of Object.entries(cases))test(name,()=>{
  function run(bin:string){
    const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    return p.stdout.toString();
  }
  expect(run(process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"))).toBe(run(process.execPath));
});

test("global identifier lookup uses inherited properties with globalThis as receiver",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`"use strict";
    const base={inherited:7};
    Object.setPrototypeOf(globalThis,new Proxy(base,{
      get(t,k,r){console.log(r===globalThis);return Reflect.get(t,k,r)},
      set(t,k,v,r){console.log(r===globalThis);return Reflect.set(t,k,v,r)}
    }));
    console.log(inherited);inherited=8;console.log(globalThis.inherited,base.inherited);`]);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["true","7","true","8 7"]);
});
