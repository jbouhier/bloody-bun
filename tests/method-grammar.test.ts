import { test } from "bun:test";
import { check } from "./check-source";

test("direct super calls require a derived constructor, including in parameter defaults",()=>{
  check(`for(const source of [
    "class A { constructor(){super()} }",
    "class B extends Object { static f(){super()} }",
    "class B extends Object { #f(x=super()){} }",
    "class B extends Object { f(){()=>super()} }",
    "({ f(){super()} })",
    "function f(){super.x}",
    "function f(){class A { static {return} }}"
  ]){try{eval(source)}catch(e){console.log(e.name)}}
  class C extends Object { constructor(){const g=()=>super();g()} f(){return super.toString()} }
  console.log(new C().f());`,[...Array(7).fill("SyntaxError"),"[object Object]"]);
});

test("class decorators preserve their receiver and compose in reverse order",()=>{
  check(`const o={wrap(fn,c){console.log(this===o,c.kind,c.name);return function(){return fn.call(this)+1}}};
    function twice(fn){return function(){return 2*fn.call(this)}}
    function label(C,c){C.label=c.name}
    @label class Example { @twice @o.wrap foo(){return 3} }
    console.log(Example.label,new Example().foo())`,["true method foo","Example 8"]);
});

test("decorated fields run their transforms for each instance",()=>{
  check(`function plus(n){return (v,c)=>function(x){return x+n}}
    class C { @plus(3) x=2; static #field=()=>0; static get(o){return o?.#field} }
    console.log(new C().x,C.get(C).name,C.get(null))`,["5 #field undefined"]);
});

test("loop assignment to a private field checks the receiver brand",()=>{
  check(`class C{#x;f(){for(this.#x of [1]){};for(this.#x in {a:2}){};return this.#x}}
    console.log(new C().f());try{C.prototype.f.call({})}catch(e){console.log(e.name)}`,["a","TypeError"]);
});

test("object methods require unique parameters and numeric keys use their values",()=>{
  check(`for(const src of ["({0})","({async x:2})","({*x:1})","({m(x,x){}})"]){try{eval(src)}catch(e){console.log(e.name)}}
    let f;(f)=function(){};console.log(f.name.length,({0x20n:true})[32])`,[...Array(4).fill("SyntaxError"),"0 true"]);
});

test("delete super throws a reference error even on a null base",()=>{
  check(`class C{static f(){delete super.x}} Object.setPrototypeOf(C,null);
    try{C.f()}catch(e){console.log(e.name)}`,["ReferenceError"])
});

test("leading decimal points work in numeric field, accessor and method names",()=>{
  check(`
    class C {get .1(){return 1} static async .2(){return 2} .3=3}
    const o={.4(){return 4}, .5:5};
    console.log(new C()[0.1],new C()[0.3],o[0.4](),o[0.5]);
    C[0.2]().then(v=>console.log(v))
  `,["1 3 4 5","2"])
});

test("super validates the receiver before evaluating a computed key",()=>{
  check(`
    class B {constructor(){throw Error("unreachable")}}
    for(const op of ["super[super()]","super[super()]=2","super[super()]++","super[super()]()"]){
      try{eval("new class extends B{constructor(){"+op+"}}()")}catch(e){console.log(e.name)}
    }
    try{eval("delete x ** 2")}catch(e){console.log(e.name)}
  `,[...Array(4).fill("ReferenceError"),"SyntaxError"])
});

test("auto-accessors use private per-receiver storage and prototype descriptors",()=>{
  check(`
    const k=Symbol("v");
    class C { accessor [k]=3; accessor #y=7; static accessor x=1; read(){return this.#y} }
    const a=new C,b=new C; a[k]=5;
    const d=Object.getOwnPropertyDescriptor(C.prototype,k);
    console.log(a[k],b[k],a.read(),C.x,d.enumerable,d.configurable,d.get.name,d.set.length);
    try{d.get.call({})}catch(e){console.log(e.name)}
    try{new class {#x=Object.preventExtensions(this)}()}catch(e){console.log(e.name)}
  `,["5 3 7 1 false true get [v] 1","TypeError","TypeError"])
});

test("private membership tests obey relational expression precedence",()=>{
  check(`
    for (const expr of ["#x in #x in this","#x in ()=>{}","1 + #x in this","!#x in this"]){
      try{Function("class A{#x;f(){return "+expr+"}}")}catch(e){console.log(e.name)}
    }
    console.log(new class {#x;test(){return !(#x in this)}}().test())
  `,[...Array(4).fill("SyntaxError"),"false"])
});

test("super reads the current home prototype after computing the key and preserves this",()=>{
  check(`
    class A{get f(){return ()=>this} get count(){return this.n} set count(v){this.n=v}}
    class B extends A{
      go(){
        this.n=2;super.count++;console.log(this.n,super.f()===this);
        for(super["x"] of [2,3]){} console.log(this.x);
        ({a:super.y}={a:5});console.log(this.y);
        const change=()=>{Object.setPrototypeOf(B.prototype,{value:42});return "value"};
        console.log(super[change()],super.value)
      }
    }
    new B().go()
  `,["3 true","3","5","42 42"])
});

test("super construction and inherited reads honor proxy traps",()=>{
  check(`
    class A{}
    const base=new Proxy(A,{construct(t,args,nt){console.log(nt===B);return Reflect.construct(t,args,nt)}});
    class B extends base{f(){return super.xyz}}
    const b=new B();
    Object.setPrototypeOf(A.prototype,new Proxy({},{get(t,k,r){return r===b?k:"wrong"}}));
    console.log(b.f())
  `,["true","xyz"])
});

test("class methods replace earlier accessor descriptors",()=>{
  check(`class C{get x(){return 1}set x(v){}x(){return 3}}
    const d=Object.getOwnPropertyDescriptor(C.prototype,"x");console.log(new C().x(),d.get,d.set,d.enumerable);
  `,["3 undefined undefined false"]);
});
