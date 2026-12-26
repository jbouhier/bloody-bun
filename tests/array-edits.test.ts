import { expect, test } from "bun:test";

const examples = {
  "sparse array length reaches uint32 maximum without materializing holes": `
    const a=new Array(4294967295);
    a[4294967294]="last";a[4294967295]="prop";a[0]=1;
    console.log(a.length,a.at(-1),a.lastIndexOf("last"),Object.keys(a).join(","));
    Object.defineProperty(a,"4000000000",{value:4,configurable:false});
    console.log(Reflect.set(a,"length",0),a.length,a[4000000000],a[4294967294],a[4294967295]);
    const b=[];b[4000000000]=5;delete b[4000000000];console.log(b.length);b.length=2;
    console.log(b.length,b[1]);
  `,
  "generic splice supports short edits near the safe integer limit": `
    const o={length:9007199254740991,9007199254740990:"end"};
    console.log(Array.prototype.splice.call(o,-1,1).join(),o.length);
  `,
  "Array.of constructs custom targets and defines data before setting length": `
    const log=[];
    function C(n){
      log.push(n);
      return new Proxy({},{
        defineProperty(o,k,d){log.push("define "+k);return Reflect.defineProperty(o,k,d)},
        set(o,k,v){log.push("set "+k);o[k]=v;return true}
      });
    }
    const a=Array.of.call(C,42);
    console.log(a[0],a.length,log.join(","));
    try{Array.of.call(function(){return Object.freeze({})},2)}catch(e){console.log(e.name)}
  `,
  "index accessors extend arrays and run before prototype reads": `
    const a=[0,,2];
    Object.defineProperty(a,"9",{get(){delete Array.prototype[1];return 0}});
    Array.prototype[1]=1;
    console.log(a.length,a.lastIndexOf(1));
    delete Array.prototype[1];`,
  "typed array iterator factories reject borrowed calls": `
    for(const key of ["keys","entries","values"]){
      try{Uint16Array.prototype[key].call([])}catch(e){console.log(e.name)}
    }`,
  "array and string iterators expose distinct branded prototypes": `
    const a=[1].values(),b="xy"[Symbol.iterator]();
    for(const it of [a,b]){
      const proto=Object.getPrototypeOf(it);
      console.log(Object.prototype.toString.call(it),Object.hasOwn(proto,"next"),proto.next.name);
      try{it.next.call(it===a?b:a)}catch(e){console.log(e.name)}
    }`,
  "reentrant length access preserves the saved iterator index": `
    let it,first=true;
    const obj={get length(){if(first){first=false;console.log(it.next().value)}return 2}};
    it=Array.prototype.keys.call(obj);
    console.log(it.next().value,it.next().value);`,
  "typed array array-like methods count elements instead of bytes": `
    const a=new Uint32Array([3,5]);let calls=0;
    a.forEach(()=>calls++);
    console.log(calls,a.at(-1),a.join(),a.includes(undefined));`,
  "array locale output accepts mixed primitives": `
    console.log([1,"x",true,1n].toLocaleString());`,
  "generic array iterators defer length and property reads": `
    let count=0;
    const o={get length(){count++;return 2},get 0(){return 4},1:5};
    const it=Array.prototype.entries.call(o);
    console.log(count,it.next().value.join(),count);
    o[1]=9;console.log(it.next().value.join(),it.next().done,count);
    console.log(Array.prototype.keys.call(o).next().value);`,
  "array iteration observes inherited values and accessors": `
    const a=[,2];Array.prototype[0]=7;
    Object.defineProperty(a,1,{get(){return 8}});
    console.log(a.values().next().value,Array.from(a).join());
    delete Array.prototype[0];`,
  "array unscopables have null prototype and non-writable binding": `
    const a=Array.prototype[Symbol.unscopables];
    console.log(Object.getPrototypeOf(a)===null,a.at,a.flatMap,a.with);
    console.log(Object.getOwnPropertyDescriptor(Array.prototype,Symbol.unscopables).writable);`,
  "join reads length before separator and resolves elements lazily": `
    const o={0:1,1:2,length:2};
    console.log(Array.prototype.join.call(o,{toString(){o[1]=7;o.length=0;return ":"}}));
    const a=[1];a.push(a,2);console.log(a.join("/"));
    a.join=function(){return this.length};console.log(a.toString());
    a.join=null;console.log(a.toString());`,
  "localized array output calls each element and forwards options": `
    const obj={toLocaleString(lang,options){return lang+options.x}};
    console.log([obj,null,obj].toLocaleString("en",{x:2}));
    try{[{toLocaleString:null}].toLocaleString()}catch(e){console.log(e.name)}`,
  "array search converts offsets after length and skips inherited holes correctly": `
    const o=Object.create({2:3});o.length=4;
    const pos={valueOf(){o[1]=2;return -3}};
    for(const m of ["indexOf","lastIndexOf","includes","at"])
      console.log(Array.prototype[m].call(o,m==="at"?pos:2,pos));
    console.log(Array.prototype.includes.call(o,undefined),Array.prototype.indexOf.call(o,undefined));`,
  "slice uses species and inherited indices": `
    const a=[0,,2];Array.prototype[1]=4;
    function Out(n){this.n=n}
    a.constructor={[Symbol.species]:Out};
    const b=a.slice(1);console.log(b instanceof Out,b.n,b[0],b.length);
    delete Array.prototype[1];`,
  "push pop shift and unshift update generic receivers in place": `
    const o={1:8,length:2};
    const a=Array.prototype;
    console.log(a.unshift.call(o,3),o[0],1 in o,o[2]);
    console.log(a.shift.call(o),a.push.call(o,7),a.pop.call(o),o.length,o[1]);`,
  "reverse preserves missing slots and rejects readonly destinations": `
    const o={0:1,length:2};
    console.log(Array.prototype.reverse.call(o)===o,0 in o,o[1]);
    for(const m of ["push","pop","shift","unshift","reverse"]){
      try{Object.freeze([1,2])[m](4)}catch(e){console.log(m,e.name)}
    }`,
  "concat observes spreadability and generic receiver": `
    const o={0:4,length:2,[Symbol.isConcatSpreadable]:true};
    const a=[1];a[Symbol.isConcatSpreadable]=false;
    const b=Array.prototype.concat.call(o,a);
    console.log(b.length,b[0],1 in b,b[2]===a);`,
  "callbacks see inherited slots and live mutations on array-like objects": `
    const o=Object.create({1:2});o.length=4;o[0]=1;
    const a=Array.prototype.map.call(o,function(v,i,source){
      if(!i){source[2]=5;source[4]=9;}
      return source===o?v+this.x:0;
    },{x:1});
    console.log(a.join(),a.length,3 in a,o[2]);
    console.log(Array.prototype.reduceRight.call(o,(x,y)=>10*x+y));`,
  "map and filter construct species before visiting values": `
    function Output(n){this.initial=n}
    const a=[1,,3];a.constructor={[Symbol.species]:Output};
    for(const b of [a.map(x=>x*2),a.filter(x=>x>1)])
      console.log(b instanceof Output,b.initial,b[0],b[2],b.length);`,
  "some stops before later getters and find visits absent slots": `
    const a={0:4,length:2,get 1(){throw 1}};
    console.log(Array.prototype.some.call(a,x=>x===4));
    const o={length:3};console.log(Array.prototype.findIndex.call(o,(x,i,s)=>s===o&&x===undefined));`,
  "flat handles depth, sparse slots and inherited indices": `
    const a=[1,,[2,,[3]]];
    console.log(JSON.stringify(a.flat(0)),JSON.stringify(a.flat()),a.flat(Infinity).join());
    const o=Object.create({0:[4,,5]});o.length=2;
    console.log(Array.prototype.flat.call(o).join());`,
  "flatMap maps only original entries and flattens one level": `
    const a=[1,,3];
    const result=a.flatMap(function(v,i,source){
      if(!i){source[2]=7;source.push(9)}
      return [v+this.offset,,[i]];
    },{offset:1});
    console.log(JSON.stringify(result));
    function Output(n){this.initial=n}
    a.constructor={[Symbol.species]:Output};
    const b=a.flat();
    console.log(b instanceof Output,b.initial,b[2],b.length);`,
  "findLast visits holes and reads each value after callback mutations": `
    const a=[1,,3], seen=[];
    const v=a.findLast(function(x,i,o){seen.push(i);if(i===2)o[0]=8;return x===this.target},{target:8});
    console.log(v,seen.join(),a.findLastIndex(x=>x===undefined));
    console.log(Array.prototype.findLast.call({length:2,1:7},x=>x>0));
    try{[].findLast(null)}catch(e){console.log(e.name)}`,
  "sort reads sparse accessors and inherited values": `
    const a=[3,,1];let captured;
    Object.defineProperty(a,"1",{get(){return 2},set(x){captured=x}});
    a.sort();console.log(a[0],captured,a[2],Object.hasOwn(a,1));
    Array.prototype[1]=4;
    const b=[3,,1];b.sort();delete Array.prototype[1];
    console.log(b.join());`,
  "sort is stable and puts holes after undefined": `
    const a=[,undefined,12,2,,1];console.log(a.sort()===a,a.join(),3 in a,4 in a);
    const b=[{k:1,v:'b'},{k:0,v:'a'},{k:1,v:'c'}];
    console.log(b.toSorted((x,y)=>x.k-y.k).map(x=>x.v).join(),b[0].v);`,
  "toSorted reads holes and compares UTF-16 units": `
    const a=[, "ﬀ","😀","0",undefined];const b=a.toSorted();
    console.log(b.join(),4 in b,0 in a);
    try {a.sort(null)} catch(e){console.log(e.name)}`,
  "sort snapshots values before comparisons": `
    const a=[3,2,1];
    a.sort((x,y)=>{a[0]=99;return x-y});
    console.log(a.join());
    const o={0:4,2:1,length:3};Array.prototype.sort.call(o);console.log(o[0],o[1],2 in o);`,
  "splice honors species and rejects invalid result objects before shifting": `
    const a=[1,2,3];
    function Result(n){this.initial=n}
    a.constructor={[Symbol.species]:Result};
    const r=a.splice(1,1);
    console.log(r instanceof Result,r.initial,r.length,r[0]);
    a.constructor=null;
    try {a.splice(0)} catch(e){console.log(e.name,a.join())}
    a.constructor={[Symbol.species]:function(){return Object.freeze({})}};
    try {a.splice(0)} catch(e){console.log(e.name,a.join())}`,
  "splice preserves sparse removals and shifts both ways": `
    const a=[1,,3,4];
    const removed=a.splice(0,2,7,8,9);
    console.log(JSON.stringify(a),removed.length,1 in removed);
    console.log(a.splice(-3,2).join(),a.join());`,
  "copy methods fill holes and skip replaced getters": `
    const a=[1,,3];
    console.log(1 in a.toReversed(),a.with(-1,9).join(),a.join());
    const o={length:2,get 0(){throw 1},1:"b"};
    console.log(Array.prototype.with.call(o,0,"a").join(),Array.prototype.toSpliced.call(o,0,1).join());`,
  "omitted and undefined delete counts differ": `
    const a=[1,2,3];console.log(a.toSpliced().join(),a.toSpliced(1).join(),a.toSpliced(1,undefined,9).join());
    console.log(a.splice().length,a.splice(1).join(),a.length);`,
  "copyWithin handles overlapping ranges and missing properties": `
    const a=[1,,3,4,5];
    console.log(a.copyWithin(1,0,4)===a,2 in a,a.join());
    console.log(a.fill(7,-3,-1).join());`,
  "generic splice mutates the receiver and respects frozen properties": `
    const o={length:3,0:"a",2:"b"};
    const r=Array.prototype.splice.call(o,0,1);
    console.log(r.join(),o.length,0 in o,o[1],2 in o);
    try { Object.freeze([1,2]).splice(0,1) } catch(e) {console.log(e.name)}`,
};
for (const [name, source] of Object.entries(examples)) {
  test(name, () => {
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
