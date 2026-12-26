import {expect,test} from "bun:test";

const cases = {
  "typed indices enforce descriptors and convert even discarded assignments": `
    const a=new Uint8Array(1);
    for(const key of ["-0","-1","1","1.5","NaN","Infinity"]){
      let seen=0;const value={valueOf(){seen++;return 8}};
      console.log(Reflect.defineProperty(a,key,{value}),Reflect.set(a,key,value),seen,Object.hasOwn(a,key));
    }
    for(const d of [{writable:false},{configurable:false},{enumerable:false},{get(){}}]){
      console.log(Reflect.defineProperty(a,"0",d));
    }
    Object.defineProperty(a,"0",{value:{valueOf(){return 258}}});console.log(a[0]);
  `,
  "typed length is independent of own descriptors and set copies in observable order": `
    const a=new Uint8Array([1,2,3]);
    Object.defineProperty(a,"length",{value:0});
    console.log(a.indexOf(2),a.includes(3),a.length,a.join());
    try{a.set({length:3,0:6,get 1(){console.log(a[0]);throw 9}})}catch(e){console.log(e)}
    a.set("45",1);console.log(a.join());
    const b=new Uint8Array(3);b.set(a);console.log(b.join());
  `,
  "generic reduce skips vanished typed indices while typed reduce visits undefined": `
    for(const generic of [true,false]) {
      const b=new ArrayBuffer(2,{maxByteLength:4}),a=new Uint8Array(b);
      const reduce=generic?Array.prototype.reduce:a.reduce;
      reduce.call(a,(acc,x,j)=>{console.log(j,x);b.resize(1);return acc},0);
    }`,
  "derived views retain prototypes, fields and shared backing storage": `
    class Words extends Uint16Array { marker=5; first(){return this[0]} }
    class Bytes extends ArrayBuffer {}
    class View extends DataView {}
    const b=new Bytes(8),v=new View(b),a=new Words(b,2);
    a[0]=12;v.setUint16(4,34,true);
    const copy=a.slice();
    console.log(a.first(),a.marker,a.join(),Words.BYTES_PER_ELEMENT,copy instanceof Words,b.slice() instanceof Bytes);
    console.log(v instanceof View, v instanceof DataView,b instanceof ArrayBuffer,v.buffer===b);`,
  "collection subclasses dispatch overridden add during construction": `
    class Doubled extends Set {add(x){return super.add(x*2)}}
    class Lookup extends Map {}
    const a=new Doubled([1,2]),m=new Lookup([[1,3]]);
    console.log(a instanceof Doubled,a instanceof Set,a.has(4),a.size,m instanceof Lookup,m.get(1));`,
  "wait and notify capture length before index coercion": `
    const b=new ArrayBuffer(8,{maxByteLength:16}),a=new Int32Array(b);
    console.log(Atomics.notify(a,{valueOf(){b.resize(0);return 1}}));
    const s=new SharedArrayBuffer(4,{maxByteLength:8}),v=new Int32Array(s);
    try{Atomics.waitAsync(v,{valueOf(){s.grow(8);return 1}},1)}catch(e){console.log(e.name)}`,
  "atomic updates return the prior element and wrap by width": `
    const b=new SharedArrayBuffer(8),a=new Int8Array(b,2,3),v=new DataView(b);
    console.log(Atomics.store(a,0,383.5),Atomics.add(a,0,1),Atomics.load(a,0),v.getInt8(2));
    console.log(Atomics.compareExchange(a,0,128,7),Atomics.compareExchange(a,0,9,1),a[0]);
    console.log(Atomics.xor(a,0,3),Atomics.or(a,0,8),Atomics.and(a,0,7),Atomics.sub(a,0,6),Atomics.exchange(a,0,12),a[0]);`,
  "atomic bigint operations use exact arithmetic and enforce content type": `
    const a=new BigUint64Array([18446744073709551615n]);
    console.log(String(Atomics.add(a,0,2n)),String(a[0]),String(Atomics.compareExchange(a,0,1n,-2n)),String(a[0]));
    for(const f of [()=>Atomics.add(a,0,1),()=>Atomics.store(new Float32Array(1),0,1),()=>Atomics.load(a,2)]){
      try{f()}catch(e){console.log(e.name)}
    }`,
  "atomic waits use byte addresses across aliased shared views": `
    const b=new SharedArrayBuffer(8),a=new Int32Array(b),c=new Int32Array(b,4);
    console.log(Atomics.wait(a,1,1),Atomics.wait(a,1,0,0));
    const wait=Atomics.waitAsync(a,1,0);
    console.log(wait.async,Atomics.notify(c,0,1),Atomics.notify(a,1));
    wait.value.then(x=>console.log(x));`,
  "typed static factories support iterables, array-like input and thisArg": `
    const a=Int8Array.from(new Set([128,3]),function(x,i){return x+this.n+i},{n:2});
    const b=BigInt64Array.of(2n,3n);
    console.log(a.join(),b.join(),Uint16Array.from({length:2,1:257}).join(),Uint8Array.of(4).length);
    try{Uint8Array.from.call(Array,[1])}catch(e){console.log(e.name)}`,
  "species constructors choose typed result and see map before callbacks": `
    const a=new Uint8Array([1,2,3]);
    a.constructor={get [Symbol.species](){console.log("ctor");return Int16Array}};
    const b=a.map(x=>{console.log(x);return x+256}),c=a.filter(x=>x<3),d=a.slice(1);
    console.log(b instanceof Int16Array,b.join(),c instanceof Int16Array,d instanceof Int16Array);
    a.constructor={[Symbol.species]:Array};
    try{a.map(x=>x)}catch(e){console.log(e.name)}`,
  "species slices reject short results, detached writes fail after argument conversion": `
    const b=new ArrayBuffer(4),a=new Uint8Array(b);
    b.constructor={[Symbol.species]:function(){return new ArrayBuffer(1)}};
    try{b.slice(0,3)}catch(e){console.log(e.name)}
    try{a.fill({valueOf(){b.transfer();return 5}})}catch(e){console.log(e.name)}
    console.log(a.length);`,
  "growable shared buffers preserve aliases, zero new bytes and reject shrinking": `
    const b=new SharedArrayBuffer(4,{maxByteLength:8}),v=new DataView(b),a=new Uint8Array(b);
    a[2]=9;b.grow(7);const c=b.slice(1,4);a[2]=3;
    console.log(b.byteLength,b.growable,b.maxByteLength,a.length,v.byteLength,a[5],new Uint8Array(c).join(),c.growable);
    for(const fn of [()=>b.grow(4),()=>b.grow(9),()=>ArrayBuffer.prototype.slice.call(b)]){
      try{fn()}catch(e){console.log(e.name)}
    }`,
  "typed transforms preserve element type and use independent buffers": `
    const a=new Uint8Array([9,10,2]),b=a.map(x=>x+250),c=a.filter(x=>x>4);
    console.log(b instanceof Uint8Array,b.join(),c instanceof Uint8Array,c.join(),b.buffer===a.buffer);
    console.log(a.toReversed().join(),a.with(-1,256).join(),a.findLast(x=>x>4),a.findLastIndex(x=>x>4),a.join());`,
  "typed sorts order numbers, NaNs, signed zeros and big integers": `
    const a=new Float64Array([NaN,10,0,-0,-1,2]),b=a.toSorted();
    console.log(a.join(),b.join(),1/b[1],1/b[2],b instanceof Float64Array);
    const c=new BigInt64Array([22n,3n,-1n]);c.sort();console.log(new BigInt64Array(c.buffer).join());`,
  "typed prototype getters and read-only element widths": `
    const a=new Uint16Array(2),p=Object.getPrototypeOf(Uint16Array.prototype);
    console.log(Object.hasOwn(a,"length"),Object.getOwnPropertyNames(a).join(),Object.prototype.toString.call(a));
    console.log(Object.getOwnPropertyDescriptor(p,"length").get.name,Uint16Array.length,Uint16Array.prototype.BYTES_PER_ELEMENT);
    console.log(Object.getOwnPropertyDescriptor(Uint16Array,"BYTES_PER_ELEMENT").writable);`,
  "typed arrays and DataView share writes at byte offsets": `
    const b=new ArrayBuffer(8), bytes=new Uint8Array(b),words=new Uint16Array(b,2,2),v=new DataView(b,1,5);
    words[0]=0x1234;
    console.log(bytes.join(),v.getUint16(1),v.getUint16(1,true),v.byteLength,v.byteOffset,v.buffer===b);
    v.setInt16(3,-2,true);
    console.log(words[1],bytes.join(),ArrayBuffer.isView(v),ArrayBuffer.isView(b));`,
  "float and bigint access preserves IEEE values, endianness and signed zero": `
    const b=new ArrayBuffer(16),v=new DataView(b),a=new Float64Array(b);
    v.setFloat64(0,-0,true);v.setFloat32(8,1.25);
    console.log(1/a[0],1/v.getFloat64(0,true),v.getFloat32(8));
    v.setBigInt64(0,-2n);
    console.log(String(v.getBigUint64(0)),String(v.getBigInt64(0)));
    v.setFloat16(2,1.00146484375);console.log(v.getFloat16(2));`,
  "bounds checks reject negative or oversized accesses and invalid receivers": `
    const b=new ArrayBuffer(8),v=new DataView(b,2,4);
    for (const f of [()=>v.getInt8(-1),()=>v.setFloat64(0,1),()=>new DataView(b,9),
      ()=>new Uint16Array(b,1),()=>new DataView({}),()=>DataView.prototype.getUint8.call({},0)]) {
      try{f()}catch(e){console.log(e.name)}
    }`,
  "subarray aliases while slice copies and set handles overlap": `
    const a=new Uint8Array([1,2,3,4]),v=a.subarray(1,3),c=a.slice(1,3);
    v[0]=9;console.log(a.join(),v.buffer===a.buffer,v.byteOffset,c.join(),c instanceof Uint8Array);
    a.set(a.subarray(0,3),1);console.log(a.join());`,
  "resizing changes tracking views and temporarily invalidates fixed views": `
    const b=new ArrayBuffer(6,{maxByteLength:10}),a=new Uint8Array(b,2),v=new DataView(b,2,3);
    a[1]=7;b.resize(4);console.log(a.length,b.resizable,b.maxByteLength,a[1]);
    try{v.getUint8(0)}catch(e){console.log(e.name)}
    b.resize(9);console.log(a.length,v.byteLength,v.getUint8(1),a[6]);
    const c=b.transferToFixedLength(10);console.log(b.detached,a.length,c.byteLength,c.resizable);`,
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

test("immutable slices and transfers reject writes before coercion",()=>{
  const source=`
    const b=new ArrayBuffer(4),a=new Uint8Array(b);a[1]=43;
    const c=b.sliceToImmutable(1,3),d=b.transferToImmutable(6);
    console.log(c.immutable,d.immutable,b.detached,new Uint8Array(c).join(),new Uint8Array(d).join());
    const v=new DataView(c),bytes=new Uint8Array(c),index={valueOf(){console.log("index");return 0}};
    for(const fn of [()=>v.setUint8(index,0),()=>Atomics.add(bytes,index,1),()=>bytes.fill(0),()=>c.transfer()]){
      try{fn()}catch(e){console.log(e.name)}
    }
    console.log(Reflect.set(bytes,"0",2),bytes[0],c.slice().immutable);`;
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual([
    "true true true 43,0 0,43,0,0,0,0","TypeError","TypeError","TypeError","TypeError","false 43 false",
  ]);
});

test("out-of-bounds typed indices never fall through to inherited numeric keys",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    const b=new ArrayBuffer(2,{maxByteLength:8}),a=new Uint8Array(b,0,2);
    a.__proto__={1:7,"-1":9};b.resize(0);
    console.log(a[1],1 in a,a[-1],-1 in a);
  `],{timeout:5000});
  expect(p.stdout.toString().trim()).toBe("undefined false undefined false");
});

test("typed copies use internal length and validate indices after coercing replacement",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    const b=new ArrayBuffer(2,{maxByteLength:8}),a=new Uint8Array(b);
    a.set([2,1]);Object.defineProperty(a,"length",{get(){throw 3}});
    console.log(a.toSorted().join(),a.toReversed().join(),a.findLastIndex(x=>x>0));
    console.log(a.with(1,{valueOf(){a[0]=4;return 7}}).join());
    console.log(a.with(4,{valueOf(){b.resize(5);return 8}}).join());
    try{a.with(-1,{valueOf(){b.resize(1);return 2}})}catch(e){console.log(e.name)}
  `]);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("1,2 1,2 1\n4,7\n4,1\nRangeError");
});
test("subarray can share an immutable buffer while a copying species must be writable",()=>{
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",`
    const a=new Uint8Array(new Uint8Array([1,2]).buffer.transferToImmutable());
    const sub=a.subarray(1);
    console.log(sub[0],sub.buffer===a.buffer);
    a.constructor={[Symbol.species]:function(){return sub}};
    try{a.slice(0,1)}catch(e){console.log(e.name)}
  `]);
  expect(p.stdout.toString().trim()).toBe("2 true\nTypeError");
});

test("out-of-bounds and detached DataView getters return zero while reads still throw",()=>{
  const source=`
    const b=new ArrayBuffer(8,{maxByteLength:12}),v=new DataView(b,2,4);
    function show(){console.log(v.byteLength,v.byteOffset);try{console.log(v.getInt8(0))}catch(e){console.log(e.name)}}
    b.resize(3);show();b.resize(8);show();b.transfer();show();
    const C=Object.defineProperty(function(){}.bind(null),"prototype",{get(){throw Error()}});
    for(const [T,args] of [[ArrayBuffer,[4,{maxByteLength:2}]],[DataView,[new ArrayBuffer(1),2]]]){
      try{Reflect.construct(T,args,C)}catch(e){console.log(e.name)}
    }`;
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",source],{timeout:5000});
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["0 0","TypeError","4 2","0","0 0","TypeError","RangeError","RangeError"]);
});

test("typed arrays respect nested species, replaced iterator next and Symbol lengths",()=>{
  const source=`
    class A extends Uint8Array {} class B extends A {}
    const b=new B(3);console.log(B[Symbol.species]===B,b.map(x=>x) instanceof B,b.slice() instanceof B);
    try{new B(Symbol())}catch(e){console.log(e.name)}
    const proto=Object.getPrototypeOf([].values()),prev=proto.next;
    let i=3;proto.next=function(){return {value:i,done:!i--}};
    const a=new Uint8Array([0]);proto.next=prev;console.log(a.join())`;
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",source],{timeout:5000});
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["true true true","TypeError","3,2,1"]);
});

test("allocation limits apply after the new target prototype lookup",()=>{
  const source=`
    const C=Object.defineProperty(function(){}.bind(null),"prototype",{get(){throw Error("prototype")}});
    for(const T of [ArrayBuffer,SharedArrayBuffer]){
      try{Reflect.construct(T,[2**52],C)}catch(e){console.log(e.message)}
    }`;
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",source],{timeout:5000});
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["prototype","prototype"]);
});

test("typed-array inherited proxy queries and invalid receiver indices",()=>{
  const source=`
    const a=new Uint8Array(2),b=new Uint8Array(1);
    console.log(Reflect.set(a,"1",5,b));
    Object.setPrototypeOf(a,new Proxy({},{has(){throw Error("observed")}}));
    try{Reflect.has(a,"other")}catch(e){console.log(e.message)}`;
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",source],{timeout:5000});
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["false","observed"]);
});
test("large DataViews retain tail bytes across growth and transfer",()=>{
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",`
    const n=24*1024*1024,b=new ArrayBuffer(n,{maxByteLength:n+16}),d=new DataView(b);
    d.setUint32(n-4,0x12345678);b.resize(n+16);
    console.log(d.getUint32(n-4),d.getUint32(n+12));
    const c=b.transfer();console.log(b.detached,c.byteLength,new DataView(c).getUint32(n-4));
  `],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("305419896 0\ntrue 25165840 305419896");
});
