import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("allKeyed preserves source order, symbol keys and null prototypes",()=>{
  check(`const a=Promise.withResolvers(),b=Promise.withResolvers(),k=Symbol();
    const obj={__proto__:{inherited:1},a:a.promise,b:b.promise,[k]:3};
    Object.defineProperty(obj,"hidden",{get(){throw 1}});
    Promise.allKeyed(obj).then(o=>console.log(Object.getPrototypeOf(o)===null,Object.keys(o).join(),o.a,o.b,o[k]));
    b.resolve(2);a.resolve(1)`,["true a,b 1 2 3"]);
});
test("allSettledKeyed keeps rejection reasons and allKeyed rejects accessor errors",()=>{
  check(`Promise.allKeyed({get x(){throw 7}}).catch(e=>console.log(e));
    Promise.allSettledKeyed({ok:2,bad:Promise.reject("no")}).then(o=>console.log(o.ok.status,o.ok.value,o.bad.status,o.bad.reason))`,
    ["7","fulfilled 2 rejected no"]);
});
test("promise capability functions have standard name, length and property order",()=>{
  check(`const c=Promise.withResolvers();for(const f of [c.resolve,c.reject])console.log(f.name==="",f.length,Object.getOwnPropertyNames(f).join());`,
    ["true 1 length,name","true 1 length,name"]);
});

test("catch and finally use the receiver's then and preserve completion",()=>{
  check(`
    const receiver={then(a,b){console.log(typeof a,typeof b,a===b);return 8}};
    console.log(Promise.prototype.catch.call(receiver,()=>0));
    console.log(Promise.prototype.finally.call(receiver,()=>0));
    console.log(Promise.prototype.finally.call(receiver,3));
    console.log(await Promise.resolve(9).finally(()=>42));
    try{await Promise.reject(7).finally(()=>{})}catch(e){console.log(e)}
    try{await Promise.resolve(1).finally(()=>Promise.reject(6))}catch(e){console.log(e)}
  `,["undefined function false","8","function function false","8","number number true","8","9","7","6"]);
});
test("then constructs a capability through the selected species",()=>{
  check(`
    const source=Promise.resolve(3);
    source.constructor={[Symbol.species]:function C(executor){
      executor(x=>console.log("ok",x),x=>console.log("error",x));
      this.label="custom";
    }};
    console.log(source.then(x=>x+1).label);
    source.then(()=>{throw 5});
    console.log(Object.getOwnPropertyDescriptor(Promise,Symbol.species).get.call(source)===source);
  `,["custom","true","ok 4","error 5"]);
});
