import { expect, test } from "bun:test";

const cases = {
  "charCodeAt honors custom receivers, coerced positions and replaced methods": `
    let s="abc";const obj={toString(){return "xyz"},charCodeAt:String.prototype.charCodeAt};
    console.log(s.charCodeAt({valueOf(){return 1}}),obj.charCodeAt(2),new String("abc").charCodeAt(3));
    String.prototype.charCodeAt=()=>777;console.log(s.charCodeAt(0));`,
  "match and search consult freshly constructed regex hooks and empty repeats stay empty": `
    for(const key of ["match","search","matchAll"]){
      RegExp.prototype[Symbol[key]]=function(s){return this.source+s};
      console.log("ab"[key](null))
    }
    console.log("".repeat(2**35).length)`,
  "URI component and whole URI preserve different delimiters": `
    const s="a b/+?#,;:$&=@!~*'()é😀";
    console.log(encodeURI(s),encodeURIComponent(s));
    console.log(decodeURI("%2f%3F%23%41%F0%9f%98%80"),decodeURIComponent("%2F%3f%23%41"));`,
  "URI decoding rejects invalid Unicode without replacing raw code units": String.raw`
    for (const s of ["%","%x0","%80","%C0%AF","%E2%82","%ED%A0%80","%F4%90%80%80","%FF"]) {
      try {console.log(decodeURIComponent(s))}catch(e){console.log(e.name)}
    }
    try {encodeURI("\ud800")}catch(e){console.log(e.name)}
    console.log(decodeURI("\ud800%41").charCodeAt(0));
    try {encodeURIComponent(Symbol())}catch(e){console.log(e.name)}`,
  "legacy escape and unescape operate on code units": String.raw`
    console.log(escape("a+/@é東😀"),JSON.stringify(unescape("%uD800%2a%u6771%XY")));
    console.log(unescape("%u0Z10%20%U000f"),escape(undefined));`,
  "trim removes ECMAScript whitespace while retaining U+0085 and isolated surrogates": String.raw`
    const s="\ufeff\u2002\ud800\u0085\u2029 ";
    console.log(JSON.stringify([s.trim(),s.trimStart(),s.trimEnd()]));
    console.log(s.trimLeft===s.trimStart,s.trimRight===s.trimEnd);`,
  "padding truncates by UTF-16 units and skips unused fill conversion": `
    console.log(JSON.stringify(["a".padStart(4,"😀"),"b".padEnd(4,"xy"),"foo".padEnd(2,Symbol())]));
    console.log("x".padStart(4,""),"x".padEnd(2).length);`,
  "well-formed strings preserve pairs and repair lone units": String.raw`
    for (const s of ["😀","\udfffA\ud800","\ud800\ud83d\ude00"]) {
      console.log(s.isWellFormed(),s.toWellFormed());
    }`,
  "lastIndexOf, substr and concat use string coercion and UTF-16 offsets": `
    console.log("a😀a".lastIndexOf("a",NaN),"abc".lastIndexOf("",-1),"abc".substr(-2,1));
    console.log(String.prototype.concat.call(42,"-",true),String.prototype.trim.call({toString(){return " ok "}}));`,
  "string conversion uses the receiver before the search value and position": `
    const log=[];
    const o={toString(){log.push(1);return "abcd"}};
    const s={toString(){log.push(2);return "bc"}};
    const p={valueOf(){log.push(3);return 1}};
    console.log(String.prototype.indexOf.call(o,s,p),log.join());
    try {"abc".includes(/a/)}catch(e){console.log(e.name)}
    try {"abc".slice(0n)}catch(e){console.log(e.name)}
    try {String.prototype.valueOf.call({})}catch(e){console.log(e.name)}`,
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
