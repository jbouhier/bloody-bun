import { expect, test } from "bun:test";

const cases = {
  "global spans preserve priority, empty matches and final context": String.raw`
    for(const re of [/[a-z]+-[0-9]+/g,/a*/g,/a|aa/g,/a+?/g,/(a+)/g,/^/g,/$/g]){
      const hits="aa-12 b-34!".match(re);
      console.log(JSON.stringify([hits,re.lastIndex,RegExp.leftContext,RegExp.lastMatch,RegExp.rightContext,RegExp.$1]));
    }`,
  "Unicode patterns distinguish escaped syntax from incomplete quantifiers":String.raw`
    console.log(/\$/u.test("$"),/\{/u.test("{"),/\p{Letter}/u.test("x"));
    for(const pattern of ["a{","a{2,","a}","a]"]){
      try{new RegExp(pattern,"u")}catch(e){console.log(e.name)}
    }`,
  "backreferences, lookaround and indices agree on capture order":String.raw`
    const r=/(?<=foo)(a|b)\1(?=z)/dg;
    const m=r.exec("😅foobbz");
    console.log(m[0],m[1],m.index,r.lastIndex,m.indices[1].join());
    console.log(/^(?!.*(ab).*\1)[a-z]+$/.test("abxxab"), /(?<!aa)bb/.test("bb"));`,
  "lookahead captures remain available to following backreferences":String.raw`
    console.log(/(?=(a+))a*b\1/.exec("baaabac").join());
    console.log(/^(\w+)-\1$/i.test("Test-test"));`,
  "unicode set subtraction accepts a class escape after a nested set":String.raw`
    console.log(/[[a-z]--\d]/v.test("a"),/[[0-9]--\d]/v.test("2"));`,
  "unicode ranges reject class escapes at either endpoint": String.raw`
    for(const pattern of ["[\\s-\\uFFFF]","[\\s-z]","[a-\\s]","[\\s-\\s]","[-\\s]","[\\s-]","[\\s\\-a]","[a-z-\\s]"]){
      try { console.log(new RegExp(pattern,"u").test(" ")); }catch(e){ console.log(e.name); }
    }`,
  "escape distinguishes syntax, initial letters, controls and lone surrogates": String.raw`
    for(const x of ["a+b", "4ever", "hi-there,", "/()[]", "\t\r\n", "💧", "\ud800","\uFEFF \u00a0\u202f"])
      console.log(RegExp.escape(x));
    try{RegExp.escape({toString(){throw 1}})}catch(e){console.log(e.name)}`,
  "regexp whitespace includes ECMAScript separators but excludes U+0085": String.raw`
    for(const x of ["\u00a0","\uFEFF","\u2029","\u0085","\u200b","x"])
      console.log(/\s/.test(x),/\S/u.test(x),/[a\s]/.test(x),/[^\s]/.test(x));`,
  "regexp flags are inherited and generic, matching uses internal flags": `
    const r=/x/ig,d=Object.getOwnPropertyDescriptor(RegExp.prototype,"flags");
    console.log(Object.getOwnPropertyNames(r).join(),d.get.name,d.get.length,d.get.call({global:1,dotAll:true}));
    Object.defineProperty(r,"flags",{value:undefined});
    try{"x".matchAll(r)}catch(e){console.log(e.name)}
    console.log(r.test("X"),r.lastIndex);`,
  "regexp source escapes slashes and line terminators": String.raw`
    console.log(new RegExp("/").source,new RegExp("\n").source,RegExp.prototype.source);
    const d=Object.getOwnPropertyDescriptor(RegExp.prototype,"global");
    console.log(d.get.call(/x/g),d.get.call(RegExp.prototype));
    try{d.get.call({})}catch(e){console.log(e.name)}`,
  "matchAll clones lastIndex and lazily iterates repeated and empty matches": `
    const r=/a/g;r.lastIndex=1;
    const it="aba".matchAll(r);r.lastIndex=0;
    console.log(it[Symbol.iterator]()===it,it.next().value.index,it.next().done,it.next().done,r.lastIndex);
    console.log([..."😀".matchAll(/(?:)/gu)].map(x=>x.index).join());
    console.log([..."aba".matchAll("a")].length,Object.prototype.toString.call(it));`,
  "matchAll enforces global flags before custom dispatch": `
    try {"a".matchAll(/a/)}catch(e){console.log(e.name)}
    const re={[Symbol.matchAll](s){return s===value?42:0}};
    const value={toString(){throw 1}};
    console.log(String.prototype.matchAll.call(value,re));
    console.log([.../a/[Symbol.matchAll]("aaa")].length);`,
  "matchAll species controls execution and receives the cached lastIndex": `
    let calls=0;
    function Custom(pattern,flags){this.exec=()=>{calls++;return null}}
    const r=/x/g;r.constructor={[Symbol.species]:Custom};r.lastIndex=1;
    const it="xxx".matchAll(r);console.log(calls,it.next().done,calls);`,
  "custom regexp methods reject symbols as objects": `
    const fake={exec(){return Symbol()}};
    try {RegExp.prototype[Symbol.search].call(fake,"a")}catch(e){console.log(e.name)}
    try {RegExp.prototype[Symbol.split].call(Symbol())}catch(e){console.log(e.name)}`,
  "split clamps custom lastIndex and constructs the species with sticky flags": `
    function Splitter(original,flags){
      console.log(original.source,flags);
      this.exec=function(){this.lastIndex=100;return {length:0}};
    }
    const r=/a/g;r.constructor={[Symbol.species]:Splitter};
    console.log(JSON.stringify("foo".split(r)));
    RegExp.prototype.exec=function(){this.lastIndex=100;return {length:0}};
    console.log(JSON.stringify("foo".split(/a/)));`,
  "literal replacement supports special dollar tokens and empty searches": `
    console.log("abc".replace("b","[$&][$\x60][$'][$$][$1]"));
    console.log("ab".replaceAll("","-"),"aaaaa".replaceAll("aa","x"));
    console.log("aa".replace("a",(v,i,s)=>v+i+s));`,
  "regexp replacement expands captures including unmatched and named groups": `
    console.log("ab ac".replace(/(?<one>a)(b)?/g,"$2:$1:$<one>:$01:$12"));
    console.log("😀é".replaceAll(/(é)/gu,(m,v,i,s)=>i+":"+v+s.length));
    console.log("😀a".replace(/(?:)/gu,"_"));`,
  "replaceAll requires global regex and custom replacement sees original receiver": `
    try{"xx".replaceAll(/x/,"a")}catch(e){console.log(e.name)}
    const source={toString(){throw Error("unexpected")}};
    const pattern={[Symbol.replace](obj,v){return obj===source?v:"wrong"}};
    console.log(String.prototype.replaceAll.call(source,pattern,7));`,
  "empty nonunicode matches advance one code unit at a time": `
    console.log("😀".match(/(?:)/g).length,JSON.stringify("😀".split(/(?:)/)));`,
  "match and search honor custom methods before coercing the receiver": `
    const obj={toString(){throw Error("unexpected")}};
    const pattern={[Symbol.match](s){return s===obj},[Symbol.search](s){return s===obj?42:0}};
    console.log(String.prototype.match.call(obj,pattern),String.prototype.search.call(obj,pattern));`,
  "global match advances past empty hits and search restores lastIndex": `
    const r=/a/g;r.lastIndex=3;
    console.log("zza".search(r),r.lastIndex,"aba".match(r).join(),r.lastIndex);
    console.log("😀".match(/(?:)/gu).length,"zzz".match(r),"cab".match("(a)")[1]);`,
  "regexp split includes captures, suppresses empty boundaries and respects limit": `
    console.log(JSON.stringify("a1b2c".split(/(\\d)/,4)));
    console.log(JSON.stringify("abc".split(/(?:)/)),JSON.stringify("".split(/(?:)/)));
    const sep={[Symbol.split](s,n){return s+n}}; console.log("x".split(sep,4));`,
  "split converts the limit before the separator": `
    const log=[];
    const sep={toString(){log.push("sep");return ","}};
    const limit={valueOf(){log.push("limit");return 2}};
    console.log("a,b,c".split(sep,limit).join("-"),log.join());`,
  "test delegates to custom exec and rejects primitive match results": `
    const r=/z/;r.exec=s=>s==="x"?{}:null;
    console.log(r.test("x"),r.test("y"));
    r.exec=()=>1;try{r.test("")}catch(e){console.log(e.name)}`,
  "named groups retain unmatched captures and use a null prototype": `
    const m=/(?<one>a)(b)?(?<three>c)?/.exec("xa");
    console.log(m.groups.one,m.groups.three,Object.keys(m.groups).join(),Object.getPrototypeOf(m.groups)===null);
    console.log(m.indices,Object.hasOwn(m,"indices"));`,
  "indices use UTF-16 offsets and named groups alias their numeric entries": `
    const re=/(?<word>é)(x)?()/dgu;
    const m=re.exec("😀é");
    console.log(m.index,re.lastIndex,JSON.stringify(m.indices),m.indices.groups.word===m.indices[1]);
    console.log(Object.getPrototypeOf(m.indices.groups)===null,m.indices[2],m.indices[3].join());`,
  "indices without named groups have an own undefined groups field": `
    const m=/(ab)/d.exec("xab");
    console.log(m.indices[0].join(),m.indices[1].join(),Object.hasOwn(m.indices,"groups"),m.indices.groups);`,
  "lastIndex is nonconfigurable and stateful writes throw if frozen": `
    const r=/a/g,d=Object.getOwnPropertyDescriptor(r,"lastIndex");
    console.log(d.configurable,d.enumerable,d.writable);
    Object.freeze(r);
    try{r.test("a")}catch(e){console.log(e.name)}
    try{r.exec("b")}catch(e){console.log(e.name)}`,
};
for (const [name,source] of Object.entries(cases)) {
  test(name,()=>{
    function run(bin:string) {
      const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
      expect(p.stderr.toString()).toBe("");
      expect(p.exitCode).toBe(0);
      return p.stdout.toString();
    }
    const expected=run(process.execPath);
    expect(run(process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"))).toBe(expected);
  });
}

test("invalid groups and quantifiers fail while parsing even in unreachable code",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const patterns=[String.raw`/(?<a>x)\k<b>/`,String.raw`/(?<1bad>x)/u`,String.raw`/(?<x>a)(?<x>b)/`,String.raw`/(?<=abc)?/`,String.raw`/a{2,1}/`,String.raw`/\M/u`,String.raw`/\u{110000}/u`];
  for(const pattern of patterns){
    const p=Bun.spawnSync([bin,"-e","if(false){"+pattern+"}"],{timeout:5000});
    expect(p.exitCode,pattern).not.toBe(0);
  }
});

test("oversized capture substitutions respect the string length limit",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    try { "a".repeat(65536).replace(/(a+)/, "$1".repeat(1025)); }
    catch (error) { console.log(error.name); }
  `],{timeout:5000});
  expect(p.stdout.toString().trim()).toBe("RangeError");
});
