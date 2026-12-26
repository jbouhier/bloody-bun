import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("with resolves live properties and binds the base of a method call",()=>{
  check(`var n=1, obj={n:3,getN(){return this.n}},f;
    with(obj){ n+=2; f=()=>getN(); console.log(n,typeof getN) }
    console.log(n,f()); obj.n=7; console.log(f());
    with(obj){console.log(delete n,n)}
  `,["5 function","1 5","7","true 1"]);
});
test("with checks unscopables, honors local bindings and unwinds on abrupt exit",()=>{
  check(`var x=1,y=2,o={x:3,y:4,[Symbol.unscopables]:{x:true}};
    try{with(o){console.log(x,y); {let y=9; console.log(y)} throw 3}}catch(e){console.log(x,y)}
    try{with(null){}}catch(e){console.log(e.name)}
    try{eval('"use strict"; with({}){}')}catch(e){console.log(e.name)}`,["1 4","9","1 2","TypeError","SyntaxError"]);
});
test("with resolves assignment before its right side and calls proxy traps in order",()=>{
  check(`let x=1,o={x:2},log=[];
    const p=new Proxy(o,{has(t,k){log.push("has "+k);return k in t},get(t,k){log.push(typeof k);return t[k]}});
    with(p){x=(delete o.x,5)}
    console.log(x,o.x,log.join(","))`,["1 5 has x,symbol,has o,has x"]);
});
test("var inside with hoists its binding but assigns to a shadowing property",()=>{
  check(`function f(){let obj={x:0};with(obj){var x=7} console.log(x,obj.x)} f()`,["undefined 7"]);
});
