import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("mapped arguments alias parameters until deletion or a read-only definition",()=>{
  check(`function f(a,b){
    console.log(Array.isArray(arguments),Object.prototype.toString.call(arguments),arguments.callee===f);
    a=4;arguments[1]=6;console.log(...arguments,b);
    delete arguments[0];a=7;Object.defineProperty(arguments,"1",{writable:false});b=9;
    console.log(arguments[0],arguments[1],a,b);return arguments
  }
  console.log(f(1,2)[1]);`,["false [object Arguments] true","4 6 6","undefined 6 7 9","6"]);
});
test("restricted function accessors and unmapped callee use the same thrower",()=>{
  check(`function f(x){"use strict"; x=5;return arguments}
    function g(x=1){x=5;return arguments}
    const d=Object.getOwnPropertyDescriptor(Function.prototype,"caller");
    for(const a of [f(2),g(2)]){
      console.log(a[0],d.get===Object.getOwnPropertyDescriptor(a,"callee").get);
      try{a.callee}catch(e){console.log(e.name)}
    }
    try{f.arguments}catch(e){console.log(e.name)}
    try{f.caller=1}catch(e){console.log(e.name)}
    console.log(d.get===d.set,Object.isFrozen(d.get),d.get.name==="");`,
  ["2 true","TypeError","2 true","TypeError","TypeError","TypeError","true true true"]);
});
test("direct eval and arrow closures still see the enclosing arguments",()=>{
  check(`function direct(x){return eval("arguments[0]")}
    function closure(x){return ()=>arguments[0]}
    function nested(x){return function(){return arguments[0]}}
    console.log(direct(4),closure(5)(7),nested(6)(8));`,["4 5 8"]);
});
test("legacy sloppy caller hides strict callers",()=>{
  check(`function inner(){return inner.caller}
    function outer(){return inner()}
    function strict(){"use strict";return inner()}
    console.log(outer()===outer,strict()===null);`,["true true"]);
});

test("var initializers and loops assign to the active catch binding",()=>{
  check(`function f(){var x=1;try{throw 2}catch(x){
    var x=3;console.log(x);for(var x of [4])console.log(x);
    for(var x in {key:0})console.log(x);var [x]=[5];console.log(x)
  }console.log(x)}f()`,["3","4","key","5","1"]);
});
test("Annex B block functions respect outer functions and explicit arguments parameters",()=>{
  check(`function f(){{function g(){return 1}{function g(){return 2}}}console.log(g())}
    function h(){{function arguments(){}}console.log(typeof arguments)}
    function i(arguments){{function arguments(){}}console.log(typeof arguments)}
    f();h();i(2);
    (0,eval)("{function annexGlobal(){}}");
    const d=Object.getOwnPropertyDescriptor(globalThis,"annexGlobal");console.log(d.enumerable,d.configurable)`,
    ["1","function","number","true true"]);
});
test("sloppy function arguments reflect the innermost active call and clear on exit",()=>{
  check(`function f(n){
    console.log(f.arguments.length,f.arguments[0]);
    if(n)f(0);
    console.log(f.arguments[0]);
  }
  f(1,2);console.log(f.arguments);
  for(const fn of [class extends Object{},()=>{},function(){"use strict"}]){
    try{console.log(fn.arguments)}catch(e){console.log(e.name)}
  }`,["2 1","1 0","0","1","null","TypeError","TypeError","TypeError"]);
});
