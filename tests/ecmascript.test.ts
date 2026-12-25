import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const binary = process.platform === "win32" ? "./bbun.exe" : "./bbun";
const cases = {
  "property order, inheritance and JSON omissions": `
    const proto={x:7};const obj=Object.assign(Object.create(proto),{k:1,21:3},{2:5,f:()=>0});
    console.log(obj.x,Object.getPrototypeOf(obj)===proto,Object.keys(obj).join(),JSON.stringify(obj));
    console.log(JSON.stringify([undefined,()=>0,NaN]),Object.is(NaN,NaN),Object.is(-0,0),Number("0x2a"))
  `,
  "string methods use UTF-16 positions": `
    const s="a😅b";console.log(s.charAt(3),s.at(-1),s.codePointAt(1),s.charCodeAt(-1),s.slice(-3,-1));
    console.log(s.indexOf("b"),s.startsWith("😅",1),s.endsWith("😅",3),s.includes("b",4));
    console.log("  abc  ".trim().toUpperCase(),"a::b::".split("::").join(),s.split("").length,/^a/.test(s))
  `,
  "numeric separators and parenthesized operators": `
    console.log(1_000+0xFF_FF,0b11_11,(-2)**2,null??(false||7),Array.from({length:3},(_,i)=>i).join())
  `,
  "collection identity and insertion order": `
    const a={},b={};
    const m=new Map([[a,4],[b,7],[NaN,8],[1,9],["1",2]]);
    m.set(a,5).set(NaN,4);m.delete(b);
    console.log(m.size,m.get(a),m.has(b),m.get(NaN),[...m.values()].join());
    const set=new Set([2,1,2,3]);set.delete(1);set.add(1);
    console.log(set.size,[...set].join(),Array.from(new Map([["x",1]])).length)
  `,
  "hoisting and temporal dead zones": `
    function check(){
      console.log(local);
      if(false){var local=3}
      var local=7;var local;
      try {console.log(typeof hidden);let hidden=1} catch(err){console.log(err.name)}
      return local
    }
    console.log(check())
  `,
  "error identity and rethrow": `
    const problem=new RangeError("outside");
    try {try {throw problem} catch(err){throw err}} catch(e) {
      console.log(e===problem,e instanceof RangeError,e instanceof Error,e.message,String(e))
    }
  `,
  "explicit and bound receivers": `
    function sum(a,b){return this.n+a+b}
    const ctx={n:3};const add=sum.bind(ctx,5);
    console.log(sum.call(ctx,1,2),sum.apply(ctx,[2,4]),add(8))
  `,
  "class inheritance and method receivers": `
    class Base {
      constructor(x){this.x=x}
      get value(){return this.x}
      inc(){return this.x+1}
      static make(x){return new Base(x)}
    }
    class Twice extends Base {inc(){return super.inc()*2}}
    const obj=new Twice(20);
    console.log(obj.value,obj.inc(),obj instanceof Base,obj instanceof Twice,Base.make(4).value)
  `,
  "constructor functions and prototype lookup": `
    function Point(x){this.x=x}
    Point.prototype.offset=function(n){return this.x+n};
    const p=new Point(9);
    console.log(p.offset(5),p.constructor===Point,'offset' in p,Object.keys(p).join())
  `,
  "optional chains skip keys and arguments": `
    let x=0;const a=null,b={n:4,f(v){return this.n+v}};
    console.log(a?.[x++].f(),b.missing?.(x++),b?.f(3),b.f?.(2),x)
  `,
  "sparse arrays preserve holes through map and slice": `
    const a=[,1,undefined,,3];delete a[1];a.length=6;
    let n=0;const b=a.map(x=>{n++;return x}).slice(0,5);
    console.log(n,0 in b,2 in b,b.includes(undefined),b.indexOf(undefined),Object.keys(b).join(),JSON.stringify(b))
  `,
  "bitwise conversions and precedence": `
    let x=0b1010; x<<=33; x^=0o77; x&=255; x|=256;
    console.log(x, -1>>>0, -7>>1, 1<<31, ~NaN, 4294967297|0, 2+3<<1, 1|2&4)
  `,
  "logical assignment evaluates the reference once": `
    const a=[0]; let i=0; a[i++] ||= 7; a[0] ??= missing();
    a[0] &&= 2; a[0] **= 4; a[0] %= 10;
    console.log(i,a[0],typeof missing,void i++,i)
  `,
  "loop control and per-iteration closures": `
    const jobs=[]; for(let i=0;i<5;i++){ if(i===1)continue; if(i===4)break; jobs.push(()=>i) }
    let x=0; do {x++} while(x<3);
    for(;;){ if(x===5)break; x++ }
    console.log(jobs.map(f=>f()).join(),x)
  `,
  "switch default and fallthrough": `
    let out='';
    for(const i of [0,1,2,3]){
      switch(i){case 0:continue;default:out+='d';case 1:out+='a';break;case 2:out+='b'}
      out+='!'
    }
    console.log(out)
  `,
  "finally preserves or replaces abrupt completions": `
    let log='';
    function f(x){try {if(x)throw x;return 4} catch(e){throw e} finally {log+='a';log+='b';if(x===1)return 7}}
    console.log(f(0),f(1));try{f(2)}catch(e){console.log(e,log)}
  `,
  "function hoisting, receivers and arguments": `
    const obj=make(3);
    function make(x){return {x, get(y=this.x){return ()=>this.x+y+arguments.length}}}
    const f=function fact(n=4){return n<2?1:n*fact(n-1)};
    console.log(obj.get()(),obj.get(...[4])(),f())
  `,
  "nested templates": 'let x=3; console.log(`a${{v:`b${x}`}.v}c${x+2}`)',
  "object and array destructuring": `
    const {a:[x,,y=4,...tail],...other}={a:[1,2,undefined,5,6],b:3};
    const entries=[]; for(const [key,v] of Object.entries(other)) entries.push([key,v+1]);
    console.log(x,y,tail.join(),JSON.stringify(Object.fromEntries(entries)))
  `,
  "computed keys, spread and enumeration": `
    const a={['k'+1]:2,...{v:3}};let s='';
    for(const k in a)s+=k;
    console.log(s,'v' in a,Object.hasOwn(a,'q'),Object.values(a).join(),Object.keys([4,5]).join())
  `,
  "array callbacks and Unicode iteration": `
    const a=Array.from('a😅b',(v,i)=>i+v);
    console.log(a.at(-2),a.slice(-2).join(),a.some(s=>s.length===3),a.every(s=>s.length>1),a.findIndex(s=>s.length===3));
    console.log([NaN].includes(NaN),Array.isArray(a),Array.of(3).pop(),[1,2,3].indexOf(2,-2))
  `,
  "JSON and numbers": `
    const a=JSON.parse('[1,2,3]');a.length=2;
    console.log(Math.max(...a),Math.pow(3,2),Math.trunc(-1.5),Math.round(-1.5),Number.isNaN(NaN),Number.isInteger('3'))
  `,
};

for (const [name, source] of Object.entries(cases)) {
  test(name, () => {
    const reference = Bun.spawnSync(["bun", "-e", source]);
    const actual = Bun.spawnSync([binary, "-e", source], { timeout: 5000 });
    expect(reference.stderr.toString()).toBe("");
    expect(reference.exitCode).toBe(0);
    expect(actual.stderr.toString()).toBe("");
    expect(actual.exitCode).toBe(0);
    expect(actual.stdout.toString()).toBe(reference.stdout.toString());
  });
}

test("bundled language cases agree across Blood and Bun", () => {
  const dir = mkdtempSync(join(tmpdir(), "bbun-ecma-"));
  try {
    const source = Object.values(cases).map(code => `{
${code}
}`).join("\n");
    const entry = join(dir, "entry.js");
    writeFileSync(entry, source);
    const result = Bun.spawnSync([binary, "build", entry]);
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
    const file = join(dir, "bundle.js");
    writeFileSync(file, result.stdout);
    const expected = Bun.spawnSync(["bun", entry]);
    expect(expected.exitCode).toBe(0);
    for (const host of [binary, "bun"]) {
      const actual = Bun.spawnSync([host, file], { timeout: 5000 });
      expect(actual.stderr.toString()).toBe("");
      expect(actual.exitCode).toBe(0);
      expect(actual.stdout.toString()).toBe(expected.stdout.toString());
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("invalid syntax fails before any statements run", () => {
  for (const invalid of [
    "if (false) break", "switch(1){case 1:continue}", "while(false){function f(){break}}",
    "return 1", "throw;", "try {}", "try {} catch e {}", "if(false) a?.b=1",
    "1__0", "0x_F", "null ?? 2 || 3", "-2 ** 2",
  ]) {
    const run = Bun.spawnSync([binary, "-e", 'console.log("ran");' + invalid], { timeout: 5000 });
    expect(run.exitCode, invalid).toBe(1);
    expect(run.stdout.toString(), invalid).toBe("");
  }
});
