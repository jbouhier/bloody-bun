import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("fixed and significant digits round the exact binary fraction",()=>{
  check(`console.log((1.005).toFixed(2),(-2.5).toFixed(),(-0).toFixed(2));
    console.log((0.0001).toExponential(20),(25).toExponential(0),(100).toExponential());
    console.log((9.999).toPrecision(3),(1e-7).toPrecision(2),(0).toPrecision(4));
    console.log((1000000000000000128).toFixed(0),Number.MIN_VALUE.toPrecision(3));
    console.log((0.1).toFixed(100).length,Number.prototype.toFixed());`,
    ["1.00 -3 0.00","1.00000000000000004792e-4 3e+1 1e+2","10.0 1.0e-7 0.000","1000000000000000128 4.94e-324","102 0"]);
});
test("digit conversion and nonfinite values follow method-specific ordering",()=>{
  check(`for(const name of ["toFixed","toPrecision","toExponential"]){
    try{console.log(Infinity[name](101))}catch(e){console.log(e.name)}
    try{Number.prototype[name].call({}, {valueOf(){throw 1}})}catch(e){console.log(e.name)}
  }
  console.log(Number("\\ufeff\\u2028 25\\u00a0"),Number("INFINITY"));`,
  ["RangeError","TypeError","Infinity","TypeError","Infinity","TypeError","25 NaN"]);
});
test("strict assignment evaluates the right side before failing to write",()=>{
  check(`"use strict";let n=0;try{missing=(++n,(1).toFixed(101))}catch(e){console.log(e.name,n)}
    try{missing=++n}catch(e){console.log(e.name,n)}`,["RangeError 1","ReferenceError 2"]);
});
test("assignment cannot resolve a missing strict binding retroactively",()=>{
  check(`"use strict";try{created=(globalThis.created=5)}catch(e){console.log(e.name,created)}`,["ReferenceError 5"]);
});
test("numeric prefix parsing skips ECMAScript whitespace and line terminators",()=>{
  check(String.raw`
    for(const ch of ["\u00a0","\u000b","\u1680","\u2028","\u2029","\ufeff","\u3000"]){
      console.log(parseInt(ch+"0x10!",0),parseFloat(ch+"-1.25e2x"));
    }
    console.log(parseInt("\u180e1"),parseFloat("\u00851"));
  `,[...Array(7).fill("16 -125"),"NaN NaN"]);
});

test("BigInt reads concatenated binary strings and coerces the radix once",()=>{
  check(`let s="0b1";for(let i=0;i<128;i++)s+="0";
    console.log(BigInt(s)===2n**128n,Boolean.prototype.toString.length,Boolean.prototype.valueOf.length);
    for(const r of [Symbol(),2n,{valueOf(){throw Error()}}]){try{(2n).toString(r)}catch(e){console.log(e.name)}}
    console.log(Reflect.construct(Object,[],BigInt) instanceof BigInt);
    try{Reflect.construct(BigInt,[])}catch(e){console.log(e.name)}`,["true 0 0","TypeError","TypeError","Error","true","TypeError"]);
});

test("remainder preserves negative zero, large quotients and infinite divisors",()=>{
  check(`
    console.log(1/(-10%2),1/(-0%3),1%Infinity,-7%Infinity);
    console.log(1e308%3,Infinity%2,2%0)
  `,["-Infinity -Infinity 1 -7","2 NaN NaN"])
});

test("string ordering compares UTF-16 units including lone surrogates",()=>{
  check(String.raw`
    console.log("\uD800"<"\uDC00","\uDC00">="\uD800","😀"<"\uE000","\uD800"<="\uD800");
  `,["true true true true"])
});

test("non-decimal numbers round beyond 64 bits and reject internal signs",()=>{
  check(`
    console.log(Number("0x10000000000000000")===2**64,Number("0x+12"),Number("0b1_0"));
    console.log(Number("0x"+"f".repeat(256)),Number("0b1"+"0".repeat(1024)));
    console.log(0x10000000000000000===2**64, 0o2000000000000000000000===2**64)
  `,["true NaN NaN","Infinity Infinity","true true"])
});
