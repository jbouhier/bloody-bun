import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("grapheme clusters keep UTF-16 offsets and independent cursors",()=>{
  check(`const s=new Intl.Segmenter("en").segment("Á👩🏽‍🚀🇫🇷Z");
    console.log([...s].map(x=>x.index).join(","));
    const a=s[Symbol.iterator](),b=s[Symbol.iterator]();
    console.log(a.next().value.segment,a.next().value.segment,b.next().value.segment);
    console.log(s.containing(4).segment,s.containing(-1),s.containing(14));`,
    ["0,2,9,13","Á 👩🏽‍🚀 Á","👩🏽‍🚀 undefined undefined"]);
});
test("word and sentence boundaries keep punctuation and trailing whitespace",()=>{
  check(`const w=new Intl.Segmenter("en",{granularity:"word"});
    const s=new Intl.Segmenter("en",{granularity:"sentence"});
    console.log([...w.segment("don't pay 1.25!")].filter(x=>x.isWordLike).map(x=>x.segment).join("|"));
    console.log([...s.segment("We left. Next? Yes!")].map(x=>x.segment).join("|"));`,
    ["don't|pay|1.25","We left. |Next? |Yes!"]);
});
