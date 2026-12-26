import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("generator return waits for finally and preserves the pending completion",()=>{
  check(`function* f(){try{yield 1}finally{yield 2;yield 3}}
    const a=f();console.log(a.next().value,a.return(42).value,a.next().value,JSON.stringify(a.next()));
    const b=f();b.next();b.return(1);console.log(JSON.stringify(b.return(5)))`,
    ['1 2 3 {"value":42,"done":true}','{"value":5,"done":true}']);
});
test("generator throw enters catch, nested finally blocks unwind inside out",()=>{
  check(`function* f(){try{try{yield 1}catch(e){yield e;throw 4}finally{yield 3}}finally{yield 5}}
    const a=f();console.log(a.next().value,a.throw(2).value,a.next().value,a.next().value);
    try{a.next()}catch(e){console.log(e)}console.log(a.next().done)`,["1 2 3 5","4","true"]);
});
test("a return or throw in finally replaces the previous completion",()=>{
  check(`function* f(){try{return 1}finally{yield 2;return 3}}
    const a=f();console.log(a.next().value,a.next().value);
    function* g(){try{yield 10}finally{throw 99}}
    const b=g();b.next();try{b.return(20)}catch(e){console.log(e)}`,["2 3","99"]);
});
test("for-of retains iteration scope and closes the source on generator return",()=>{
  check(`function* source(){try{yield 1;yield 2;yield 3}finally{console.log("closed")}}
    function* outer(){for(const n of source()){yield ()=>n}}
    const g=outer(),one=g.next().value,two=g.next().value;
    console.log(one(),two());console.log(g.return(11).value)`,["1 2","closed","11"]);
});
test("generator cleanup disposes active block and loop resources",()=>{
  check(`function item(n){return {[Symbol.dispose](){console.log(n)}}}
    function* f(){using first=item(1);for(using second of [item(2)]){yield 0}}
    const g=f();g.next();g.return()`,["2","1"]);
});
test("nested yields preserve evaluation order without repeating earlier side effects",()=>{
  check(`let calls=0;
    function* f(){const v=(++calls + (yield 1)) * (yield 2); yield yield v; return calls}
    const g=f();console.log(g.next().value,g.next(3).value,g.next(4).value,g.next(7).value,g.next().value)`,["1 2 16 7 1"]);
});
test("yield in spread, assignment and conditionals resumes the selected operand",()=>{
  check(`function* f(){let x; x=yield; const obj={...yield 2,...yield 3};
    const n=x ? yield 4 : yield 5; return [obj.a,obj.b,n]}
    const g=f();g.next();console.log(g.next(false).value,g.next({a:1}).value,g.next({b:2}).value,g.next(9).value.join())`,["2 3 5 1,2,9"]);
});
