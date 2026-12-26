import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}


test("sloppy leading zeros distinguish octal and non-octal decimal numbers",()=>{
  check("console.log(070, 009, 018, 00, 08.5)",["56 9 18 0 8.5"]);
});
test("strict leading zeros, malformed escapes and missing numeric boundaries fail early",()=>{
  check(String.raw`for (const s of ['"use strict"; 08','"use strict"; 00','0_7','1foo','2e+','"\\u123"','"\\uZZZZ"']){
    try{eval(s)}catch(e){console.log(e.name)}
  }`,Array(7).fill("SyntaxError"));
});
test("block lexical names conflict with nested var declarations in the same function",()=>{
  check(`for(const body of ["{let n; if(1){var n}}","{class X{} {var X}}","{function* f(){} function f(){}}"]){
    try{Function(body)}catch(e){console.log(e.name)}
  }`,Array(3).fill("SyntaxError"));
});
