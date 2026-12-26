import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("Unicode 17 properties match new letters and aliases both inside and outside classes",()=>{
  check(String.raw`console.log(/\p{Alphabetic}/u.test("\u088F"),/\p{Alpha}/u.test("\u088F"));
    console.log(/\p{Script=Sidetic}/u.test("\u{10940}"),/[\p{sc=Sidt}]/u.test("\u{10940}"));
    console.log(/\P{Letter}/u.test("\u{10940}"),/\p{Assigned}/u.test("\u{1fac8}"))`,
    ["true true","true true","false true"]);
});
test("RegExp constructor observes match, constructor, source and flags in order",()=>{
  check(`const log=[];
    const r={get [Symbol.match](){log.push("match");return true},
      get constructor(){log.push("ctor")},get source(){log.push("source");return "a"},
      get flags(){log.push("flags");return "i"}};
    console.log(RegExp(r).test("A"),log.join());
    const x=/x/;x.constructor=null;console.log(x===RegExp(x));
    console.log(new RegExp({toString(){return "abc"}}).test("abc"))`,["true match,ctor,source,flags","false","true"]);
});
test("unassigned code points have the Unknown script",()=>{
  check(String.raw`console.log(/\p{sc=Unknown}/u.test("\u0378"),/\p{scx=Zzzz}/u.test("\u0378"))`,["true true"]);
});
test("Unicode properties distinguish lone surrogates, pairs, private use and replacement text",()=>{
  check(String.raw`
    console.log(/^\p{Cs}+$/u.test("\uDC00\uD800"),/\p{Surrogate}/u.test("😄�"));
    console.log(/\p{Other}/u.test("\uD800"),/\p{So}/u.test("\uD800"),/\p{So}/u.test("�"));
    console.log(/\p{Co}/u.test("\uD800"),/\p{Co}/u.test("\uE000"));
    const r=/\p{Cs}/dgu,m=r.exec("🐈\uD800x");console.log(m.index,r.lastIndex,m[0].charCodeAt(0),m.indices[0].join());
  `,["true false","true false true","false true","2 3 55296 2,3"]);
});
