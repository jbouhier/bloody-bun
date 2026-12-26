import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("shadow evaluation isolates state and wraps callable arguments and results",()=>{
  check(`const a=new ShadowRealm(), b=new ShadowRealm();
    a.evaluate("globalThis.x=5");console.log(a.evaluate("x"),b.evaluate("typeof x"),a.evaluate("typeof process"));
    const f=a.evaluate("function add(cb,n){return cb(x+n)};add");
    console.log(f(v=>2*v,3),f.name,f.length,Object.getPrototypeOf(f)===Function.prototype);
    console.log(a.evaluate("add")===f,a.evaluate("Symbol.iterator")===Symbol.iterator);`,
    ["5 undefined undefined","16 add 2 true","false true"]);
});
test("objects and exceptions cannot cross a shadow realm boundary",()=>{
  check(`const r=new ShadowRealm();
    for(const source of ['({})','throw 10','...','eval("...")']){
      try{r.evaluate(source)}catch(e){console.log(e.name)}
    }
    const f=r.evaluate("v=>v()");
    for(const arg of [{},()=>({}),()=>{throw 123}]){try{f(arg)}catch(e){console.log(e.name)}}
    console.log(r.evaluate("42"));`,
  ["TypeError","TypeError","SyntaxError","TypeError","TypeError","TypeError","TypeError","42"]);
});
