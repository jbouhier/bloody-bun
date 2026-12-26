import { test } from "bun:test";
import { check } from "./check-source";

test("new accepts expression operands and primitive constructors throw at runtime",()=>{
  check(`for(const s of ["new 1","new 'x'","new new Number(1)","new true","new null"]){try{eval(s)}catch(e){console.log(e.name)}}
    console.log("prototype" in Array,"call" in Object);
    for(const o of [null,undefined]){try{delete o.a}catch(e){console.log(e.name)}}`,
    [...Array(5).fill("TypeError"),"true true","TypeError","TypeError"]);
});

test("new resolves global overrides, aliases and constructor prototypes at runtime",()=>{
  check(`
    const D=Date, P=Promise, R=RegExp;
    globalThis.Date=function(v){this.value=v};
    console.log(new Date(8).value, new D(12).getTime());
    console.log(new P(r=>r(1)) instanceof P);
    const pattern=/x/;console.log(new R(pattern)===pattern);
    function F(){} F.prototype=7;
    console.log(Object.getPrototypeOf(new F())===Object.prototype);
    let reads=0;
    Object.defineProperty(globalThis,"Array",{get(){reads++;return Date}});
    console.log(new Array(9).value,reads);
  `,["8 12","true","false","true","9 1"])
});

test("native constructor prototypes shadow inherited getters",()=>{
  check(`
    let reads=0;
    Object.defineProperty(Function.prototype,"prototype",{get(){reads++;return Array.prototype}});
    console.log(1 instanceof Function.prototype,reads,[] instanceof Function.prototype,reads);
    console.log(new Intl.Locale("en-u-rg-true").toString())
  `,["false 0 true 1","en-u-rg"])
});

test("dynamic functions parse before prototype lookup, without a synthetic inner binding",()=>{
  check(`
    const fn=new Function("return typeof anonymous");
    console.log(fn.name,fn());
    class F extends Function {}
    const f=new F("x","return x+2");
    console.log(f instanceof F,f instanceof Function,f(3));
    const ctor=new Proxy(function(){},{get(){throw Error("prototype read")}});
    for(const C of [Function,(async function(){}).constructor,(function*(){}).constructor,(async function*(){}).constructor]){
      try{Reflect.construct(C,["#"],ctor)}catch(e){console.log(e.name)}
    }
    try{new Function("/*","*/) {")}catch(e){console.log(e.name)}
  `,["anonymous undefined","true true 5",...Array(5).fill("SyntaxError")])
});

test("nested bound constructors replace matching intermediate new targets",()=>{
  check(`
    function A(){this.target=new.target}
    const B=A.bind(null), C=B.bind(null), value=Reflect.construct(C,[],B);
    console.log(value.target===A,Object.getPrototypeOf(value)===A.prototype);
    delete decodeURI.length; delete decodeURI.name;
    console.log(decodeURI.length,decodeURI.name==="")
  `,["true true","0 true"])
});

test("a class inheriting from a native constructor sees Object prototype accessors",()=>{
  check(`class A extends Object.getPrototypeOf(Int8Array){}
    console.log(A.__proto__===Object.getPrototypeOf(A),A.from===Int8Array.from);
    console.log(Object.create(Array.prototype) instanceof Array,Object.setPrototypeOf([],null) instanceof Array)`,["true true","true false"]);
});
