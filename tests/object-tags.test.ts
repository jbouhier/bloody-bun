import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("object tags read boxed primitive and inherited symbols",()=>{
  check(`const tag=x=>Object.prototype.toString.call(x);
    console.log(tag(String.prototype),tag(Boolean.prototype),tag(1n),tag(Promise.resolve(1)));
    Boolean.prototype[Symbol.toStringTag]="flag";
    delete Set.prototype[Symbol.toStringTag];delete BigInt.prototype[Symbol.toStringTag];
    console.log(tag(true),tag(new Set()),tag(1n),tag(new Proxy([],{})),tag(new Proxy(function(){},{})));`,
  ["[object String] [object Boolean] [object BigInt] [object Promise]","[object flag] [object Object] [object Object] [object Array] [object Function]"]);
});
test("entries and values check each property again after getters run",()=>{
  check(`for(const op of [Object.entries,Object.values]){
    const x={get a(){delete this.b;Object.defineProperty(this,'c',{enumerable:false});return 1},b:2,c:3};
    console.log(JSON.stringify(op(x)))
  }`,['[["a",1]]','[1]']);
});

test("Reflect rejects symbol primitives before converting keys or enumerating arguments",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    const sym=Symbol(),key={toString(){throw 1}};
    let errors=0;
    for(const method of ["get","set","getOwnPropertyDescriptor","defineProperty","deleteProperty","has","ownKeys","getPrototypeOf","setPrototypeOf","isExtensible","preventExtensions"]){
      try{Reflect[method](sym,key)}catch(e){if(e instanceof TypeError)errors++}
    }
    for(const action of [()=>Reflect.apply(()=>0,null,sym),()=>Reflect.construct(Object,sym),()=>Reflect.setPrototypeOf({},sym)]){
      try{action()}catch(e){if(e instanceof TypeError)errors++}
    }
    console.log(errors,Reflect.get(Object(sym),"description"));
  `],{timeout:5000});
  expect(p.stdout.toString().trim()).toBe("14 undefined");
});
test("own keys preserve creation order through descriptor changes and reinsertion",()=>{
  check(`
    const x={a:1,b:2};
    Object.defineProperty(x,"a",{enumerable:false});x.c=3;
    console.log(Object.getOwnPropertyNames(x).join(","),Object.keys(x).join(","));
    Object.defineProperty(x,"a",{enumerable:true});
    console.log(Object.keys(x).join(","));
    delete x.a;x.a=4;console.log(Reflect.ownKeys(x).join(","));
    const a=[];a.z=1;a[4]=2;Object.defineProperty(a,"1",{value:3});
    console.log(Object.getOwnPropertyNames(a).join(","),Object.keys(a).join(","));
    const re=/a/;re.z=2;console.log(Object.getOwnPropertyNames(re).join(","));
    const f=()=>{};f.x=1;Object.defineProperty(f,"name",{enumerable:true});console.log(Object.keys(f).join(","));
  `,["a,b,c b,c","a,b,c","b,c,a","1,4,length,z 4,z","lastIndex,z","name,x"]);
});
test("delete evaluates non-references once and leaves literals and this intact",()=>{
  check(`
    "use strict";
    let count=0;
    console.log(delete true,delete false,delete null,delete this,delete (count++),count);
    console.log(true,false,null);
    try{delete (()=>{throw 7})()}catch(e){console.log(e)}
  `,["true true true true true 1","true false null","7"]);
});
