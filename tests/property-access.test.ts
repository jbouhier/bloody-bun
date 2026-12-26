import { test } from "bun:test";
import { check } from "./check-source";

test("lookup preserves primitive receivers and hasOwnProperty converts the key first",()=>{
  check(`
    "use strict";
    Object.defineProperty(Boolean.prototype,"toString",{get(){let t=typeof this;return ()=>t}});
    console.log([true,false].toLocaleString());
    Object.defineProperty(Object.prototype,"inherited",{get(){return this===Array}});
    console.log(Array.inherited);
    try{Object.prototype.hasOwnProperty.call(null,{toString(){throw 42}})}catch(e){console.log(e)}
  `,["boolean,boolean","true","42"])
});

test("symbol primitives stay immutable and compare by identity after unboxing",()=>{
  check(`
    const s=Symbol("x"); s.a=1;console.log(s.a);
    try{(function(){"use strict";s.a=2})()}catch(e){console.log(e.name)}
    try{new String(s)}catch(e){console.log(e.name)}
    console.log(String(s), Object(s)==s, s=="Symbol(x)");
    Object.defineProperty(Symbol.prototype,Symbol.toPrimitive,{value:null});
    console.log(Object(s)=="Symbol(x)",Object(s)==s);
  `,["undefined","TypeError","TypeError","Symbol(x) true false","false true"])
});

test("grouped optional references preserve receivers and optional eval is indirect",()=>{
  check(`
    const o={v:42,f(){return this.v}};
    function testEval(){const local=1;return eval?.("typeof local")}
    console.log((o?.f)(),(o?.f)?.(),testEval(),true ?.30 : false);
    try{(null?.f)()}catch(e){console.log(e.name)}
  `,["42 42 undefined 0.3","TypeError"])
});

test("indirect eval creates enumerable deletable variable and function bindings",()=>{
  check(`
    (0,eval)("var added=1;function addedFn(){}");
    for(const k of ["added","addedFn"]){
      const d=Object.getOwnPropertyDescriptor(globalThis,k);
      console.log(d.enumerable,d.configurable,d.writable,Object.keys(globalThis).includes(k),delete globalThis[k])
    }
  `,["true true true true true","true true true true true"])
});

test("primitive property writes dispatch through the prototype with the original receiver",()=>{
  check(`
    for(const x of [0,false,"",1n,Symbol()]){
      Object.setPrototypeOf(Object.getPrototypeOf(x),new Proxy({},{set(t,k,v,r){console.log(r===x,k,v);return true}}));
      x.answer=42
    }
  `,Array(5).fill("true answer 42"))
});

test("with bindings resolve before initialization and recheck existence at access",()=>{
  check(`
    var o={x:1}; with(o){var x=delete o.x} console.log(o.x,x);
    const log=[];
    const p=new Proxy({y:1},{has(t,k){if(k==="y")log.push(k);return k in t}});
    with(p){y=2}console.log(log.join(),p.y);
    const gone={z:1,get [Symbol.unscopables](){delete this.z}};
    with(gone){try{(function(){"use strict";return z})()}catch(e){console.log(e.name)}}
    var src={get key(){log.push("get");return 2}};
    var env=new Proxy({},{has(t,k){log.push(k);return false}});
    log.length=0;
    with(env){var {key:out}=src}console.log(log.join(),out)
  `,["true undefined","y,y 2","ReferenceError","src,out,get 2"])
});

test("optional delete skips keys only for nullish bases and removes the final property",()=>{
  check(`let count=0,o={x:{y:1}},n=null;
    console.log(delete n?.[count++],count,delete o?.x.y,o.x.y,delete o?.["x"],o.x);
  `,["true 0 true undefined true undefined"]);
});

test("string primitives expose permanent index and length properties to delete",()=>{
  check(`console.log(delete "a"[0],delete "a".length,delete "a"[1]);
    try{eval('"use strict";delete "a"[0]')}catch(e){console.log(e.name)}`,["false false true","TypeError"]);
});

test("propertyIsEnumerable coerces its key before checking the receiver",()=>{
  check(`try{Object.prototype.propertyIsEnumerable.call(null,{toString(){throw 17}})}catch(e){console.log(e)}`,["17"]);
});
test("native source labels retain symbol names and accessor prefixes",()=>{
  check(`console.log(RegExp.prototype[Symbol.split].toString());
    console.log(Object.getOwnPropertyDescriptor(RegExp.prototype,"flags").get.toString());
    console.log(Object.getOwnPropertyDescriptor(Object.prototype,"__proto__").set.toString())`,
    ["function [Symbol.split]() { [native code] }","function get flags() { [native code] }","function set __proto__() { [native code] }"]);
});
test("switching an accessor back to a data property defaults writable to false",()=>{
  check(`const proto={x:1},child=Object.create(proto);
    Object.defineProperty(proto,"x",{set(v){}});
    Object.defineProperty(proto,"x",{value:3});
    child.x=4;
    console.log(child.x,Object.hasOwn(child,"x"),Object.getOwnPropertyDescriptor(proto,"x").writable);
    Object.defineProperty(proto,"x",{get(){return 7}});
    Object.defineProperty(proto,"x",{writable:true});
    console.log(proto.x,Reflect.set(child,"x",9),child.x)`,["3 false false","undefined true 9"]);
});
