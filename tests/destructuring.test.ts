import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("destructuring uses ordinary assignment and detects lexical conflicts",()=>{
  check(`[created]=[42];console.log(globalThis.created);
    const box={x:0};with(box){[x]=[3]}console.log(box.x);
    try{[z]=[1];let z}catch(e){console.log(e.name)}
    try{(function(){"use strict";[other]=[2]})()}catch(e){console.log(e.name)}`,
    ["42","3","ReferenceError","ReferenceError"]);
});
test("array destructuring respects deleted and shadowed iterator methods",()=>{
  check(`const a=[1];a[Symbol.iterator]=null;
    try{const [x]=a}catch(e){console.log(e.name)}
    delete Array.prototype[Symbol.iterator];
    try{(async function*([x]=[1]){})()}catch(e){console.log(e.name)}`,
    ["TypeError","TypeError"]);
});
