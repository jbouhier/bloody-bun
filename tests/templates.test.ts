import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("tagged templates preserve receiver, frozen site identity, raw escapes and substitutions",()=>{
  check('let last; const obj={tag(a,x){console.log(this===obj,Object.isFrozen(a),Object.isFrozen(a.raw),a[0].length,a.raw[0].length,x,a[1],a===last);last=a}}; for(let i=0;i<2;i++)obj.tag`a\\n${i}b`',[
    "true true true 2 3 0 b false","true true true 2 3 1 b true"]);
});
test("invalid template escapes are undefined only in tags",()=>{
  check('function tag(a){console.log(a[0]===undefined,a.raw[0])} tag`\\xg`; console.log(`\\u{1f600}\\x21`)',["true \\xg","😀!"]);
});
test("new.target follows Reflect.construct, super and lexical arrows",()=>{
  check(`function A(){return ()=>new.target} function B(){}
    console.log(A()()===undefined,new A()()===A,Reflect.construct(A,[],B)()===B);
    class C {constructor(){this.target=new.target}} class D extends C {}
    console.log(new D().target===D)`,["true true true","true"]);
});
test("String.raw interleaves reads and coercion, skips unused substitutions",()=>{
  check(`let log=[];
    const parts={length:2,get 0(){log.push("a");return "A"},get 1(){log.push("b");return "B"}};
    console.log(String.raw({raw:parts},{toString(){log.push("x");return "X"}}, Symbol()),log.join(""));
    console.log(String.raw({raw:"abc"},"*"),String.raw.length);
    try{String.raw({raw:["",""]},Symbol())}catch(e){console.log(e.name)}`,["AXB axb","a*bc 1","TypeError"]);
});
test("literal control characters and legacy escapes follow strictness",()=>{
  check('console.log(Number("  +2\t"),"\\101\\7\\8","\\400".length); try{eval(\'"use strict"; "\\\\12"\')}catch(e){console.log(e.name)}',["2 A\u00078 2","SyntaxError"]);
});
test("new.target resolves in defaults and direct eval, and resets in field initializers",()=>{
  check(`function F(arg=new.target){console.log(arg===F,eval("new.target")===F)}
    new F(); F();
    class C { field=new.target; static {this.value=new.target} }
    console.log(new C().field,C.value);
    try{eval("()=>new.target")}catch(e){console.log(e.name)}`,["true true","false false","undefined undefined","SyntaxError"]);
});
test("a substitution starts an expression and the tail can be divided",()=>{
  check('console.log(`${/a/.source}${/b/.source}`,`4${0}` / 2)',["ab 20"]);
});
test("new constructs the function returned by a template tag",()=>{
  check('function tag(a){return class {constructor(x){this.s=a[0]+x}}} console.log(new tag`hi`(1).s)',["hi1"]);
});
test("new.target cannot be assigned or incremented",()=>{
  check(`for(const s of ["new.target=0","++new.target"]){try{Function(s)}catch(e){console.log(e.name)}}`,["SyntaxError","SyntaxError"]);
});
