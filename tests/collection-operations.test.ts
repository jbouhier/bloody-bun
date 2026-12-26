import { test } from "bun:test";
import { check } from "./check-source";

test("nested array proxies expose length and element accesses to flat and flatMap",()=>{
  check(`
    const log=[];
    const p=new Proxy([2,3],{get(t,k,r){log.push(k);return Reflect.get(t,k,r)}});
    console.log([p].flat().join(),[1].flatMap(()=>p).join(),log.join());
  `,["2,3 2,3 length,0,1,length,0,1"])
});

test("typed arrays reject extension locks when the indexed properties can change",()=>{
  check(`
    const a=new ArrayBuffer(4,{maxByteLength:8}),s=new SharedArrayBuffer(4,{maxByteLength:8});
    for(const view of [new Uint8Array(a,0,0),new Uint8Array(a,0,1),new Uint8Array(s),new Uint8Array(s,0,1)]){
      console.log(Reflect.preventExtensions(view),Object.isExtensible(view));
    }
    try{Object.freeze(new Uint8Array(a,4))}catch(e){console.log(e.name)}
  `,["false true","false true","false true","true false","TypeError"])
});

test("set union normalizes repeated negative zero and maps preserve negative values",()=>{
  check(`
    const source={size:1,has(){},keys(){return [-0,-0].values()}};
    console.log(1/[...new Set([0]).union(source)][0],1/new Map([[0,-0]]).get(0));
  `,["Infinity -Infinity"])
});

test("immutable integer-indexed prototypes reject canonical keys before conversion",()=>{
  check(`
    const a=new Uint8Array(new ArrayBuffer(1).transferToImmutable());
    const child=Object.create(a);let reads=0;
    for(const key of ["0","-0","10","NaN","1.5"]){
      console.log(Reflect.set(child,key,{valueOf(){reads++;return 1}}),Object.hasOwn(child,key));
    }
    const target=(function(){}).bind(null);
    Object.defineProperty(target,"prototype",{get(){reads++;return {}}});
    try{Reflect.construct(Uint8Array,[Symbol()],target)}catch(e){console.log(e.name,reads)}
  `,[...Array(5).fill("false false"),"TypeError 0"])
});

test("Iterator.from consults proxy prototype once and concat treats symbols as primitives",()=>{
  check(`
    let observed=0;
    const it=new Proxy([42].values(),{getPrototypeOf(t){observed++;return Reflect.getPrototypeOf(t)}});
    console.log(Iterator.from(it)===it,observed);
    Symbol.prototype[Symbol.isConcatSpreadable]=true;
    const s=Symbol();console.log([].concat(s)[0]===s)
  `,["true 1","true"])
});

test("union and symmetricDifference copy the receiver after acquiring keys and next",()=>{
  check(`
    for(const method of ["union","symmetricDifference"]){
      const s=new Set([1,2,3]);
      const other={size:0,has(){},keys(){return {get next(){s.clear();s.add(4);return ()=>({done:true})}}}};
      console.log([...s[method](other)].join())
    }
  `,["4","4"])
});

test("symbol primitives and nonempty typed arrays have distinct integrity levels",()=>{
  check(`
    const s=Symbol();
    console.log(Object.isExtensible(s),Object.isSealed(s),Object.isFrozen(s));
    const a=new Int16Array(2);
    try{Object.seal(a)}catch(e){console.log(e.name)}
    console.log(Object.isExtensible(a),Object.isSealed(a),Object.isFrozen(a));
    console.log(Object.isFrozen(Object.seal(new Int16Array(0))))
  `,["false true true","TypeError","false false false","true"])
});

test("typed array slice preserves signaling NaN bits when element types match",()=>{
  check(`
    const a=new Float32Array(4),bits=new Uint32Array(a.buffer);
    bits[1]=0x7f800001;bits[2]=0xff800012;
    console.log([...new Uint32Array(a.slice(1,3).buffer)].join())
  `,["2139095041,4286578706"])
});

test("fill observes throwing setters before traversing a large array-like",()=>{
  check(`try{Array.prototype.fill.call({length:Infinity,set 0(v){throw 9}},2)}catch(e){console.log(e)}`,["9"]);
});
test("large integer typed sorts preserve signed order and update overlapping views",()=>{
  check(`for(const C of [Uint8Array,Int8Array,Uint16Array,Int16Array]){
    const backing=new C(65538);backing.fill(3);
    const part=backing.subarray(1,65537);
    part[0]=11;part[50000]=-1;part[60000]=0;
    console.log(part.sort()===part,backing[0],backing[1],backing[2],backing[65536],backing[65537]);
  }`,["true 3 0 3 255 3","true 3 -1 0 11 3","true 3 0 3 65535 3","true 3 -1 0 11 3"]);
});
