import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("Unicode sets combine strings and code points with longest match first",()=>{
  check(String.raw`const r=/[\q{a|abc|ab}0-9]/gv;
    console.log("abcab1".match(r).join("|"));
    console.log(/[\q{ab|c}&&\q{ab|d}]/v.test("ab"),/[\q{ab|c}--\q{ab|d}]/v.test("ab"));
    console.log(/[\p{Emoji_Keycap_Sequence}&&\q{1️⃣|x}]/v.test("1️⃣"),/\p{RGI_Emoji_Flag_Sequence}/v.test("🇫🇷"));`,
    ["abc|ab|1","true false","true true"]);
});
test("v classes enforce reserved punctuation, ranges and string negation",()=>{
  check(String.raw`for(const s of ["[!!]","[-]","[a&&]","[a&&b--c]","[^\\q{xy}]","[a-z&&b]"]){
      try{new RegExp(s,"v")}catch(e){console.log(e.name)}
    }
    console.log(/[\-\!]/v.test("-"),/[[a-z]--[bc]]/v.test("b"));`,
    [...Array(6).fill("SyntaxError"),"true false"]);
});
test("Unicode simple case folding precedes set subtraction and string intersections",()=>{
  check(String.raw`
    console.log(/\p{ASCII}/iv.test("ſ"),/\P{ASCII}/iv.test("K"));
    console.log(/[\q{SK}&&\q{ſK}]/iv.test("sk"),/[\q{sk}--\q{ſK}]/iv.test("sk"));
    console.log(/[\q{ss}&&\q{ß}]/iv.test("ss"),/[\q{ss}&&\q{SS}]/v.test("ss"));
  `,["true false","true false","false false"]);
});

test("emoji string properties match long runs without exhausting the backtracking budget",()=>{
  check(String.raw`const re=/^\p{RGI_Emoji}+$/v;
    const symbols="👨🏽‍🚀🇫🇷💡👍🏿".repeat(1024);
    console.log(re.test(symbols),re.test(symbols+"X"))`,["true false"]);
});
