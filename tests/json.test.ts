import { expect, test } from "bun:test";

const cases = {
  "nested data survives aliasing, iteration, reserialization and independent child edits": `
    const codes=Array.from({length:411},(_,j)=>(j*113)%411);
    const tags=Array.from({length:411},(_,j)=>"Å🙂"+j);
    const counts=Array.from({length:411},(_,j)=>j*12345);
    const a=Array.from({length:411},(_,k)=>({code:codes[k],data:{tag:tags[k],count:counts[k]}}));
    const text=JSON.stringify(a), b=JSON.parse(text);
    let sum=11;
    for(let i=0;i<b.length;i++)sum+=b[i].code*(i+5)+b[i].data.count+(b[i].data.tag===tags[i]?4:7);
    console.log(text,JSON.stringify(b)===text,sum);
    const first=b[0], child=first.data;
    child.tag="new";
    console.log(first===b[0],child===b[0].data,child!==a[0].data,b[1].data.tag);
    b.reverse();
    console.log(b.at(-1)===first,child===b.at(-1).data,JSON.stringify(b));`,
  "nested comparison rechecks input and respects lookup effects": `
    const ids=Array.from({length:320},(_,j)=>j*3), names=Array.from({length:320},(_,j)=>"Q"+j);
    const a=Array.from({length:320},(_,j)=>({id:ids[j],nested:{str:names[j],num:ids[j]}}));
    const copy=JSON.parse(JSON.stringify(a));
    names[50]="different";
    let sum=0;
    for(let i=0;i<copy.length;i++)sum+=copy[i].nested.num+(copy[i].nested.str===names[i]?1:0);
    let hits=0;
    Object.defineProperty(names,32,{get(){hits++;return "intercepted"}});
    let x=0;
    for(let i=0;i<copy.length;i++)x+=(copy[i].nested.str===names[i]?1:0);
    console.log(sum,x,hits,copy[50].nested.str);`,
  "nested JSON validates delimiters, escapes, numbers, keys and tails": String.raw`
    const head='['+'{"i":9999,"a":{"s":"random","n":10000}},'.repeat(130);
    for(const tail of ['{"i":0,"a":{"s":"a\\tb","n":2}}','{"i":1,"a":{"s":"a","n":-0}}','{"i":42,"a":{"s":"a","n":4,"n":7}}','{"i":00,"a":{"s":"a","n":2}}','{"i":1,"a":{"s":"q","n":1}', '{"i":2,"a":{"s":"a","n":3}},','{"i":2,"a":{"s":"a","n":3}}]x']) {
      try { const a=JSON.parse(head+tail+']'); console.log(a.length,JSON.stringify(a.at(-1)),Object.is(a.at(-1).a.n,-0)) }
      catch(e){console.log(e.name)}
    }`,
  "indexed strings and shuffled numbers round-trip in either field order": `
    const a=Array.from({length:501},(_,i)=>({label:"💙"+i,key:(97*i+3)%503}));
    const json=JSON.stringify(a), b=JSON.parse(json);
    let sum=5;
    for(let i=0;i<b.length;i++)sum+=b[i].key*(i+1)+(b[i].label==="💙"+i?1:0);
    console.log(json,JSON.stringify(b)===json,sum,b[3]===b[3],a[3]!==b[3]);
    const old=b[100];
    b[100].key=-42;
    b.reverse();
    console.log(old===b[400],b[400].key,a[100].key,JSON.stringify(b));`,
  "indexed comparisons check every string and digit against independently parsed data": `
    const data=[];
    for(let i=0;i<400;i++)data.push({n:i%9,t:i===11?"p011":i===37?"p371":i===111?"x111":i===257?"p25":"p"+i});
    const parsed=JSON.parse(JSON.stringify(data));
    let count=0;
    for(let j=0;j<parsed.length;j++) count+=parsed[j].n+(parsed[j].t==="p"+j?1:0);
    console.log(count,parsed[37].t,parsed[257].t);`,
  "variable records fall back on escapes, signed numbers and invalid tails": String.raw`
    const head='['+'{"a":4,"b":"first"},{"a":7,"b":"other"},'.repeat(151);
    for(const last of ['{"a":1,"b":"x\\n"}','{"a":-0,"b":"z"}','{"a":1.25,"b":"z"}','{"a":01,"b":"x"}','{"a":1,"b":"x"},','{"a":1,"b":"x"','{"a":1,"b":"x\\q"}','{"a":2,"b":"x\ny"}']){
      try {const a=JSON.parse(head+last+']');console.log(JSON.stringify(a.at(-1)),Object.is(a.at(-1).a,-0))}
      catch(e){console.log(e.name)}
    }
    const rows=Array.from({length:310},(_,i)=>({x:i%8,s:'a"'+i}));
    console.log(JSON.stringify(rows));`,
  "number and text objects preserve identity through iteration, mutation and reordering": `
    const rows=JSON.parse(JSON.stringify(Array.from({length:345},(_,n)=>({s:"𐌀abcdef",n}))));
    let sum=0;
    for(let i=0;i<rows.length;i++) sum+=(rows[i].s==="𐌀abcdef"?7:0)+rows[i].n;
    const saved=rows[3];
    const copy=[...rows];
    console.log(sum,copy[15]===rows[15],copy[90].n,rows.at(-1).s);
    saved.s="z";
    rows.reverse();
    console.log(rows[341]===saved,copy[3]===saved,rows[341].s,JSON.stringify(rows));`,
  "re-serialization reads all fields after a reduction and respects edits": `
    const rows=JSON.parse('['+'{"num":42,"str":"abc"},'.repeat(275)+'{"num":11,"str":"abc"}]');
    let sum=0;
    for(let i=0;i<rows.length;i++) sum+=rows[i].num+(rows[i].str==="abc"?3:1);
    console.log(sum,JSON.stringify(rows),rows[0]!==rows[1]);
    Object.defineProperty(rows[7],"str",{get(){return "other"}});
    console.log(rows[7].str,rows[8].str,JSON.stringify(rows));`,
  "record reductions read each stored value and retain independent mutable objects": `
    const raw=JSON.stringify(Array.from({length:389},(_,i)=>({label:"blue",score:(i*31)%47})));
    const rows=JSON.parse(raw);
    let result=19;
    for(let k=0;k<rows.length;k++)result+=rows[k].score+(rows[k].label==="red"?2:7);
    const saved=rows[70];
    saved.score=300;
    console.log(result,saved===rows[70],rows[71].score,JSON.stringify(rows[70]));
    let n=0;
    const all=Array.from({length:250},(_,x)=>({x,price:2}));
    for(let i=0;i<all.length;i++)n+=all[i].x*all[i].price;
    console.log(n,all[0]!==all[1]);`,
  "record loops preserve effects, early exits, holes and conditional reads": `
    const rows=Array.from({length:300},(_,k)=>({k,color:"red"}));
    let hits=0;
    Object.defineProperty(rows[2],"k",{get(){hits++;return 1000}});
    rows[5].color="blue";
    let total=0;
    for(let i=0;i<rows.length;i++)total+=rows[i].k+(rows[i].color==="red"?1:0);
    delete rows[7];
    let partial=0;
    try{for(let i=0;i<rows.length;i++)partial+=rows[i].k}catch(e){console.log(e.name)}
    console.log(total,hits,partial);`,
  "record serialization agrees across decimal boundaries, reordered fields and escapes": String.raw`
    for(const length of [128,199,200,201,1001,10001,25000]){
      const data=Array.from({length},(_,i)=>({label:"a\n😅",i,tail:"z"}));
      const text=JSON.stringify(data);
      console.log(text);
      const copy=JSON.parse(text);
      console.log(copy.at(-1).i,copy[100]===copy[100],copy[101].tail);
    }`,
  "compact records preserve aliases across reads, iteration and array edits": `
    const rows=Array.from({length:300},(_,i)=>({tag:"same",serial:i,extra:17}));
    const first=rows[0], last=rows.at(-1);
    first.tag="changed";
    console.log(first===rows[0],last===rows[299],rows[1].tag,JSON.stringify(rows).length);
    const fromIterator=[...rows];
    console.log(fromIterator[0]===first,fromIterator[299]===last);
    rows.reverse();
    delete rows[2];
    rows[1]=null;
    console.log(rows[0]===last,rows.at(-1)===first,2 in rows,JSON.stringify(rows.slice(0,4))); `,
  "standalone JSON validates every number and constant and preserves descriptors": `
    const prefix='['+'{"key":"a","n":97,"live":true},'.repeat(200);
    for(const part of ["0","123456789012345","-0","1.25","1e2","01","1.","9999999999999999",""]){
      try{
        const rows=JSON.parse(prefix+'{"key":"a","n":'+part+',"live":true}]');
        const copy=JSON.stringify(rows);
        const last=rows.at(-1);
        console.log(copy.slice(-60),Object.is(last.n,-0),Object.keys(last).join(),
          last===Object.getOwnPropertyDescriptor(rows,"200").value);
      }catch(e){console.log(e.name)}
    }
    const changed=JSON.parse(prefix+'{"key":"b","n":42,"live":true}]');
    console.log(changed[200].key,changed[199].key);`,
  "compact rows observe JSON hooks and changes made by replacers": `
    const rows=Array.from({length:200},(_,n)=>({n,label:"x"}));
    console.log(JSON.stringify(rows,function(k,v){
      if(k==="0")this[1].label="replacement";
      return v;
    }).slice(0,70));
    const next=Array.from({length:200},(_,n)=>({n,label:"x"}));
    Object.prototype.toJSON=function(){return Array.isArray(this)?this:this.n};
    console.log(JSON.stringify(next));`,
  "shared record keys survive mutation, reflection and serialization": `
    const src=Array.from({length:512},(_,i)=>({pos:i,text:"shared"}));
    for(const rows of [src,JSON.parse(JSON.stringify(src))]){
      const a=rows[0], b=rows[1], c=rows[2];
      console.log(a===b, a===rows[0], Object.keys(a).join(), Object.hasOwn(a,"pos"));
      console.log(JSON.stringify(Object.getOwnPropertyDescriptor(a,"text")));
      a.pos=17;
      delete a.text;
      a.extra=true;
      Object.defineProperty(b,"text",{get(){return this.pos+1}});
      Object.freeze(c);
      console.log(Reflect.set(c,"pos",9),Object.isFrozen(c),JSON.stringify([a,b,c,rows[511]]));
    }`,
  "record serialization preserves changing string values and escaped keys": String.raw`
    const text='['+'{"k":"x","flag":true},'.repeat(256)+'{"\\u006b":"line\\n2","flag":null}]';
    const rows=JSON.parse(text);
    console.log(JSON.stringify(rows),rows[256].k,Object.keys(rows[256]).join());
    Object.prototype.toJSON=function(){return "hook"};
    console.log(JSON.stringify(rows));`,
  "large JSON arrays fall back on late shape changes and preserve duplicate keys": `
    const prefix='['+'{"a":false,"b":null},'.repeat(256);
    for(const tail of ['{"b":2,"a":3}', '{"a":1,"a":2}', '{"a":[],"b":{}}',
        '{"a":1}', '{"a":1,"b":2,"0":3}', 'null']){
      const rows=JSON.parse(prefix+tail+']');
      console.log(rows.length,JSON.stringify([rows[0],rows.at(-1)]));
    }`,
  "large record arrays keep every field, reject trailing data and recover": String.raw`
    const rows=Array.from({length:512},(_,i)=>({position:i,label:"a\n😅"}));
    const s=JSON.stringify(rows);
    for(const broken of [s+"[]",s.slice(0,-1)+",]"]){
      try{JSON.parse(broken); console.log("accepted")}catch(e){console.log(e.name)}
    }
    const copy=JSON.parse(s);
    copy[0].label="changed";
    console.log(JSON.stringify(copy));`,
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
