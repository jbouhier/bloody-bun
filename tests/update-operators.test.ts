import {expect,test} from "bun:test";
function check(source:string,expected:string[]){
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:4000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}
test("updates convert the old value once and preserve BigInt",()=>{
  check(`
    let n=0,x={valueOf(){n++;return 5n}},y=new Number(3);
    console.log(String(x++),String(x),n,--y);
    let a=Symbol();try{++a}catch(e){console.log(e.name)}
    try{a*={valueOf(){throw 42}}}catch(e){console.log(e.name)}
  `,["5 6 1 2","TypeError","TypeError"]);
});
test("key expressions run before null checks and ToPropertyKey follows the simple assignment RHS",()=>{
  check(`
    const log=[],key={toString(){log.push("key");return "a"}},o={};
    const k=()=>{log.push("expr");return key},v=()=>{log.push("rhs");return 2};
    o[k()]=v();o[k()]+=v();
    try{null[k()]+=v()}catch(e){log.push(e.name)}
    try{null[k()]=v()}catch(e){log.push(e.name)}
    console.log(log.join(),o.a);
  `,["expr,rhs,key,expr,key,rhs,expr,TypeError,expr,rhs,TypeError 4"]);
});
test("destructuring evaluates member references before reading the source",()=>{
  check(`
    const log=[],src={get x(){log.push("get");return 1}},out={};
    function target(){log.push("target");return out}
    function key(){log.push("key");return {toString(){log.push("convert");return "x"}}}
    ({x:target()[key()]}=src);console.log(log.join(),out.x);
    log.length=0;
    [target()[key()]]=(function*(){log.push("step");yield 2})();console.log(log.join(),out.x);
  `,["target,key,get,convert 1","target,key,step,convert 2"]);
});

test("sloppy call assignment evaluates the callee before raising ReferenceError",()=>{
  const source=`
    let count=0;function f(){count++;return 0}function async(){count++}
    for(const src of ["f()=f()","f()+=f()","f()++","++f()","for(f() of [1]){}","for(async() in [1]){}","'use strict'; f()=1"]){
      try{eval(src)}catch(e){console.log(e.name)}
    }console.log(count)`;
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",source],{timeout:5000});
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual([...Array(6).fill("ReferenceError"),"SyntaxError","6"]);
});
