import { expect, test } from "bun:test";

const cases = {
  "boxed string values, replacers and gaps use the live conversion methods": `
    String.prototype.toString=function(){return 42};
    console.log(JSON.stringify(new String(5)));
    console.log(JSON.stringify({5:"a",42:"b"},[new String(5)]));
    String.prototype.toString=function(){return "--"};
    console.log(JSON.stringify([1],null,new String(" ")))`,
  "raw JSON preserves digits and requires a genuine frozen wrapper": `
    const raw=JSON.rawJSON("9007199254740993");
    console.log(Object.isFrozen(raw),Object.getPrototypeOf(raw)===null,
      JSON.isRawJSON(raw),JSON.isRawJSON({rawJSON:"true"}),JSON.stringify({raw}));`,
  "raw JSON rejects whitespace, containers and malformed text": `
    for(const s of ["0 "," true","[]","{}","01","NaN",""]) {
      try { JSON.rawJSON(s); console.log("accepted") } catch(e){ console.log(e.name) }
    }`,
  "stringify runs toJSON before replacer and keeps array holes": `
    const data={toJSON(key){return key}};
    console.log(JSON.stringify({data,items:[,undefined,1n]},function(k,v){
      if(typeof v==="bigint")return JSON.rawJSON(v);
      return v;
    }));`,
  "stringify deduplicates property lists and indents nested arrays": `
    console.log(JSON.stringify({a:1,b:[{a:3,c:2}]},["b","a","b"],2))`,
  "cycles throw TypeError while repeated references serialize twice": `
    const value={a:1};console.log(JSON.stringify([value,value]));
    value.cycle=value;try{JSON.stringify(value)}catch(e){console.log(e.name)}`,
  "reviver receives source and can delete an array element": `
    const result=JSON.parse('[9007199254740993,1]',function(k,v,c){
      if(k==="0")return BigInt(c.source);
      if(k==="1")return undefined;
      return v;
    });
    console.log(String(result[0]),1 in result,result.length);`,
};
for (const [name, source] of Object.entries(cases)) {
  test(name, () => {
    function run(bin:string) {
      const p=Bun.spawnSync([bin,"-e",source]);
      expect(p.stderr.toString()).toBe("");
      expect(p.exitCode).toBe(0);
      return p.stdout.toString();
    }
    const expected=run(process.execPath);
    expect(run(process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"))).toBe(expected);
  });
}

test("boxed primitives keep their value, brand and JSON behavior", () => {
  const run=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",`
    const n=new Number("42"), b=Object(false);
    console.log(typeof n,n.valueOf(),b instanceof Boolean,b.valueOf(),Array.prototype.fill.call(false) instanceof Boolean);
    console.log(JSON.stringify([n,b,Object("ok")]));
    console.log(JSON.stringify({42:true,x:1},[n],new Number(1)));
    try{Number.prototype.valueOf.call({})}catch(e){console.log(e.name)}
  `]);
  expect(run.stderr.toString()).toBe("");
  expect(run.stdout.toString().trim()).toBe('object 42 true false true\n[42,false,"ok"]\n{\n "42": true\n}\nTypeError');
});

test("numbers switch notation at ECMAScript thresholds and isolated surrogates survive", () => {
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",String.raw`
    console.log(JSON.stringify([1e-7,-1.25e-6,1e20,1e21,9007199254740992,"\ud83dX\udfff","\ud83d\ude00"]));
  `]);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe(JSON.stringify([1e-7,-1.25e-6,1e20,1e21,9007199254740992,"\ud83dX\udfff","😀"]));
});

test("JSON walks proxies and propagates reviver traps",()=>{
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",`
    console.log(JSON.stringify(new Proxy([0,1],{})),JSON.stringify(new Proxy({x:1,y:2},{}),new Proxy(["y"],{})));
    const log=[];
    const obj=JSON.parse('{"a":0,"b":1}',function(k,v){
      if(k==="a")this.b=new Proxy([1,2],{
        defineProperty(o,k,d){log.push("def"+k);return Reflect.defineProperty(o,k,d)},
        deleteProperty(o,k){log.push("del"+k);return Reflect.deleteProperty(o,k)}
      });
      if(k!=="1")return v;
    });
    console.log(log.join(","),JSON.stringify(obj));
    Object.defineProperty(BigInt.prototype,"toJSON",{get(){"use strict";return ()=>typeof this}});
    console.log(JSON.stringify(1n));
  `]);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe('[0,1] {"y":2}\ndef0,del1 {"a":0,"b":[1,null]}\n"bigint"');
});
test("JSON exposes original keys to replacers and keeps lone surrogates distinct",()=>{
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",String.raw`
    let obj={"\0x":1,["\ud800"]:2,["\ufffd"]:3};
    const a=[];console.log(JSON.stringify(obj,(k,v)=>{if(k)a.push(k.charCodeAt(0));return v}));
    console.log(a.join(),Object.keys(obj)[1]==="\ud800",JSON.parse('{"\\u0000x":8}')["\0x"]);
  `]);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe('{"\\u0000x":1,"\\ud800":2,"�":3}\n0,55296,65533 true 8');
});
