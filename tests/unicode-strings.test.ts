import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("canonical ordering, composition, Hangul and compatibility decomposition",()=>{
  check(String.raw`console.log("e\u0301".normalize(),"é".normalize("NFD")==="e\u0301");
    console.log("A\u0315\u0300".normalize()==="À\u0315","ﬀ".normalize("NFKC"),"①".normalize("NFKD"));
    console.log("한".normalize("NFD").length,"한".normalize("NFD").normalize()==="한");
    console.log("\ud800".normalize().charCodeAt(0));
    try{"".normalize("abc")}catch(e){console.log(e.name)}`,
    ["é true","true ff 1","3 true","55296","RangeError"]);
});
test("case conversion preserves surrogate units and applies contextual and locale rules",()=>{
  check(String.raw`console.log("ΟΣ".toLowerCase(),"İ".toLowerCase()==="i\u0307","straße".toUpperCase());
    console.log("Iİ".toLocaleLowerCase("tr"),"iı".toLocaleUpperCase("az"),"\ud800".toUpperCase().charCodeAt(0));
    console.log("𐐀".toLowerCase(),"ﬃ".toUpperCase())`,["ος true STRASSE","ıi İI 55296","𐐨 FFI"]);
});
test("legacy HTML string methods escape attribute quotes and share trim aliases",()=>{
  check(`console.log("x".bold(),"<".link('a"b'),"z".fontcolor("red"));
    console.log(String.prototype.trimStart===String.prototype.trimLeft,String.prototype.trimRight===String.prototype.trimEnd)`,
    ['<b>x</b> <a href="a&quot;b"><</a> <font color="red">z</font>',"true true"]);
});
test("collation compares canonically equivalent text, numeric runs, accents and case",()=>{
  check(String.raw`const c=new Intl.Collator("en",{numeric:true});
    console.log(c.compare("é","e\u0301"),c.compare("x2","x10")<0,c.compare===c.compare);
    console.log("É".localeCompare("e","en",{sensitivity:"base"}),["C","b","A"].sort(c.compare).join())`,["0 true true","0 A,b,C"]);
});
test("collator locale extensions survive matching options and drop overridden values",()=>{
  check(`const C=Intl.Collator;
    console.log(new C("en-u-kf-upper-kn",{numeric:true}).resolvedOptions().locale);
    console.log(new C("en-u-kn",{numeric:false}).resolvedOptions().locale);
    console.log(new C("de-u-co-phonebk",{collation:"pinyin"}).resolvedOptions().locale);
    console.log(["AE","Ä"].sort(new C("de",{usage:"search"}).compare).join())`,
    ["en-u-kf-upper-kn","en","de-u-co-phonebk","AE,Ä"]);
});
test("Lithuanian dot handling respects intervening combining classes",()=>{
  check(String.raw`console.log("I\u0323\u0301".toLocaleLowerCase("lt")==="i\u0307\u0323\u0301");
    console.log("i\u0323\u0307".toLocaleUpperCase("lt")==="I\u0323");
    console.log("Ì".toLocaleLowerCase("lt")==="i\u0307\u0300")`,["true","true","true"]);
});
