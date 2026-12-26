import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("sloppy block functions have a var binding and copy only at declaration",()=>{
  check(`function f(flag){
    console.log(typeof fn);
    if(flag){console.log(fn());function fn(){return 1}}
    console.log(typeof fn);
  } f(false);f(true);
  function g(){var h=2; {console.log(h());function h(){return 3}}console.log(h())} g();`,
  ["undefined","undefined","undefined","1","function","3","3"]);
});
test("strict functions, parameters and lexical bindings suppress Annex B copying",()=>{
  check(`function f(p){let g=3;{function p(){} function g(){}}console.log(p,g)}
    f(2);(function(){"use strict";{function x(){}}console.log(typeof x)})();`,["2 3","undefined"]);
});
test("switch and eval create the right function binding in the caller",()=>{
  check(`function f(){eval("{function fn(){return 42}}");console.log(fn())}
    f();(0,eval)("if(true) function globalFn(){return 5}");console.log(globalThis.globalFn());
    function s(){switch(0){case 0: console.log(x());function x(){return 3}}console.log(x())}s();`,["42","5","3","3"]);
});
test("parameter eval rejects conflicting var declarations before any side effects",()=>{
  check(`let writes=0;
    function a(value=eval("writes++;var arguments")){}
    function b(p=eval("writes++;var later"),later=0){}
    function c(p=eval("var local=3")){return local}
    for(const f of [a,b]){try{f()}catch(e){console.log(e.name)}}
    console.log(writes,c());
    {let y=1;try{eval("var y=5")}catch(e){console.log(e.name)}console.log(y)}`,
    ["SyntaxError","SyntaxError","0 3","SyntaxError","1"]);
});
test("Annex B updates an existing top-level function and eval preflights global declarations",()=>{
  check(`if(true) function outer(){return 2} function outer(){return 1}
    console.log(outer());
    try{(0,eval)("function before(){} function NaN(){} var after;")}catch(e){console.log(e.name)}
    console.log("before" in globalThis,"after" in globalThis)`,["2","TypeError","false false"]);
});
test("sloppy eval can introduce deletable bindings without changing existing locals",()=>{
  check(`function f(arg){
    var kept=1;
    return eval("if(true){var temporary=2} var kept; var arg; let lexical; (function(){return [delete temporary,typeof temporary,delete kept,delete arg,delete lexical]})")
  }
  const probe=f(3);console.log(...probe());console.log(...probe());`,
  ["true undefined false false false","true undefined false false false"]);
});
