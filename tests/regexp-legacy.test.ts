import {expect,test} from "bun:test";

function run(source:string) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  return p.stdout.toString().trim().split(/\r?\n/);
}

test("legacy RegExp accessors retain the last successful match",()=>{
  expect(run(`
    /(a)(b)/.test("🐈abc"); /z/.exec("x");
    console.log(RegExp.$1,RegExp.$2,RegExp.lastParen,RegExp["$&"],RegExp.leftContext,RegExp.rightContext);
    console.log(RegExp.input);RegExp.$_=42;console.log(typeof RegExp.input,RegExp.input);
    class R extends RegExp {}
    try{R.input}catch(e){console.log(e.name)}
  `)).toEqual(["a b b ab 🐈 c","🐈abc","string 42","TypeError"]);
});
test("compile resets the cursor, copies internal flags, and enforces legacy receiver checks",()=>{
  expect(run(`
    const r=/x/g,s=/y/i;r.lastIndex=5;Object.defineProperty(s,"flags",{value:"m"});
    console.log(r.compile(s)===r,r.flags,r.source,r.lastIndex);
    class R extends RegExp {}
    for(const f of [()=>r.compile(s,""),()=>new R().compile("x"),()=>r.compile("[")]){
      try{f()}catch(e){console.log(e.name)}
    }
    Object.freeze(r);try{r.compile("abc")}catch(e){console.log(e.name,r.source)}
  `)).toEqual(["true i y 0","TypeError","TypeError","SyntaxError","TypeError abc"]);
});
test("non-Unicode patterns handle identity, octal and surrogate escapes",()=>{
  expect(run(String.raw`
    console.log(/\A\a\8/.test("Aa8"),/\141/.test("a"),/(a)\1/.test("aa"));
    console.log(/[\uD800-\uDBFF][\uDC00-\uDFFF]/.test("🐈"),/\uD83D/.test("🐈"));
    console.log(/\c!/.test("\\c!"),/\xZ\uQ/.test("xZuQ"));
  `)).toEqual(["true true true","true true","true true"]);
});
test("a backslash cannot escape Unicode line terminators in regex literals",()=>{
  expect(run(`for(const n of [8232,8233])for(const p of ["","a"]){
    try{eval("/"+p+String.fromCharCode(92,n)+"/")}catch(e){console.log(e.name)}
  }`)).toEqual(Array(4).fill("SyntaxError"));
});
test("string separators skip symbol hooks while boxed strings dispatch them",()=>{
  expect(run(`
    for(const k of ["match","matchAll","split","replace","search"]){
      Object.defineProperty(String.prototype,Symbol[k],{get(){throw 17}});
    }
    const text="a,b,c";
    console.log(text.match(",").index,[...text.matchAll(",")].length,text.split(",").length,text.search(","));
    console.log(text.replace(",",""),text.replaceAll(",",""));
    try{text.match(new String(","))}catch(e){console.log(e)}
  `)).toEqual(["1 2 3 1","ab,c abc","17"]);
});
test("empty classes, forward references and line terminators match ECMAScript semantics",()=>{
  expect(run(String.raw`
    console.log(/[]a/.test("a"),/[^]a/.test("\na"),/[]*/.exec("a")[0].length);
    console.log(/\1(A)(B)\2/.exec("ABB")[0],/\1(A)/u.test("A"));
    for(const t of ["\r","\n","\u2028","\u2029"])console.log(/./.test(t),/./s.test(t),/^b/m.test("a"+t+"b"),/a$/m.test("a"+t));
  `)).toEqual(["false true 0","ABB true",...Array(4).fill("false true true true")]);
});
test("Unicode buffer boundaries are independent of multiline mode",()=>{
  expect(run(String.raw`
    console.log(/\Ax/mu.test("\nx"),/x\z/mu.test("x\n"),/x\Z/u.test("x\r\n"),/x\Z/u.test("x\n\n"));
    console.log(/\A/.test("A"),/\z/.test("z"),/\Z/.test("Z"));
  `)).toEqual(["false false true false","true true true"]);
});
test("duplicate capture names expose the participating branch and its indices",()=>{
  expect(run(String.raw`
    const pattern=/(?:(?<x>a)|(?<x>b))\k<x>/d;
    for(const text of ["aa","bb"]){
      const m=pattern.exec(text);
      console.log(m.groups.x,m.indices.groups.x.join(","),m[1],m[2]);
    }
    console.log(pattern.test("ab"),"a".replace(/(?<x>a)|(?<x>b)/,"<$<x>>"));
    console.log(/(?<\u03c0>.)/u.exec("x").groups.π,/(?<x\uD801\uDCA4>.)/.exec("a").groups.x𐒤);
  `)).toEqual(["a 0,1 a undefined","b 0,1 undefined b","false <a>","x a"]);
});
test("nested regular expression modifiers restore the surrounding line mode",()=>{
  expect(run(String.raw`
    console.log(/(?-m:^a$)|^b$/m.test("x\na\ny"),/(?-m:^a$)|^b$/m.test("x\u2028b\ry"));
    console.log(/(?s:.)(?-s:.)/.test("\n\r"),/(?s:.)(?-s:.)/.test("\na"));
  `)).toEqual(["false true","false true"]);
});
test("modifier groups allow an empty removal list after enabled flags",()=>{
  expect(run(String.raw`console.log(/(?s-:^.$)/.test("\n"),/(?i-:a)/.test("A"),/(?m-:^x)/.test("\rx"))`)).toEqual(["true true true"]);
});

test("Unicode regexes distinguish lone surrogate escapes from complete pairs",()=>{
  expect(run(String.raw`
    console.log(/\uD83D\uDE00/u.test("😀"),/\uDE00/u.test("😀"),/\uDE00/u.test("\uDE00"));
    console.log(/[\uD800-\uDBFF]/u.test("\uD801"),/[\uD800-\uDBFF]/u.test("😀"));
    console.log(/k/iu.test("K"),/ſ/iu.test("S"),/\u{10400}/iu.test("𐐨"));
  `)).toEqual(["true false true","true false","true true true"]);
});

test("unicode escapes distinguish syntax, class backspace and decimal escapes",()=>{
  expect(run(String.raw`
    for(const p of ["\\!", "[\\1]", "[\\B]", "\\01", "\\é"]){
      try{new RegExp(p,"u");console.log("accepted")}catch(e){console.log(e.name)}
    }
    console.log(/[\b]/u.test("\b"),/[\-]/u.test("-"),/\$/u.test("$"));
  `)).toEqual([...Array(5).fill("SyntaxError"),"true true true"])
});

test("empty global replacements coerce lastIndex through ToLength",()=>{
  expect(run(`
    const r=/a/g;let seen=0;
    r.exec=()=>{if(seen++)return null;r.lastIndex={valueOf(){return Infinity}};return {0:"",index:0,length:1}};
    r[Symbol.replace]("","");console.log(r.lastIndex);
  `)).toEqual(["9007199254740992"])
});

test("unicode case modifiers keep decimal and word classes within ECMAScript ranges",()=>{
  expect(run(String.raw`
    console.log(/\d/iu.test("٣"),/\w/iu.test("π"),/\w/iu.test("K"));
    console.log(/(?i:\w)/u.test("ſ"),/(?i:\W)/u.test("K"),/(?i:\bſ)/u.test("ſ"));
    console.log(/(?i:\P{Lu})/u.test("A"),/\P{Lu}/iv.test("A"));
    console.log(/a$/.test("a\n"),/(?m:a$)/.test("a\n"));
  `)).toEqual(["false false true","true false true","true false","false true"])
});

test("scoped removal of ignoreCase restores ASCII boundaries",()=>{
  expect(run(String.raw`
    console.log(/(?-i:\w)/iu.test("ſ"),/(?-i:\W)/iu.test("ſ"),/(?-i:Z\bſ)/iu.test("Zſ"));
  `)).toEqual(["false true true"])
});
test("eval, RegExp and compile retain raw lone surrogates",()=>{
  expect(run(String.raw`
    for(const c of ["\ud800","\udfff"]){
      const r=eval("/"+c+"/u");
      console.log(r.source===c,r.test(c),r.test("\ufffd"),eval("'"+c+"'")===c);
      const q=new RegExp(c);
      console.log(q.source===c,q.test(c),/x/.compile(q).source===c,eval("/\\"+c+"/").source==="\\"+c);
    }
  `)).toEqual(["true true false true","true true true true","true true false true","true true true true"]);
});
test("RegExp reads slots before prototype and reloads them after lastIndex coercion",()=>{
  expect(run(`
    let p=/a/,c=function(){}.bind(null);
    Object.defineProperty(c,"prototype",{get(){p.compile("b");return RegExp.prototype}});
    console.log(Reflect.construct(RegExp,[p],c).source);
    p.lastIndex={valueOf(){p.compile("a","y");return 1}};
    console.log(p.test("ba"),p.lastIndex);
    console.log(/^[^\\S]+$/u.test("\\ufeff "),/[\\S]/.test("\\ufeff"));
  `)).toEqual(["a","true 2","true false"]);
});
test("legacy canonicalization uses common uppercase mappings and Unicode control escapes",()=>{
  expect(run(String.raw`
    console.log(/µ/i.test("μ"),/(\u039c)+/i.test("µ"),/[\xb5]/i.test("Μ"),/K/i.test("k"),/ß/i.test("ẞ"));
    console.log(/\cA/u.test("\x01"),/[\cz]/u.test("\x1a"),/\0A/u.test("\0A"));
  `)).toEqual(["true true true false false","true true true"]);
});
test("an unmatched opening parenthesis reports SyntaxError without reading past the pattern",()=>{
  expect(run('for(const f of ["","u","v"])try{new RegExp("(",f)}catch(e){console.log(e.name)}')).toEqual(["SyntaxError","SyntaxError","SyntaxError"]);
});
test("legacy astral quantifiers apply to one code unit even on empty input",()=>{
  expect(run(String.raw`
    console.log(/🐸?/.test(""),/🐸?/u.test(""),/🐸?/.test("\ud83d"));
    console.log(Object.getOwnPropertyDescriptor(RegExp,"input").get.toString());
  `)).toEqual(["false true true","function get input() { [native code] }"]);
});
