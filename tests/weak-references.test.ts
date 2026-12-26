import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("weak references preserve identity and validate targets and receivers",()=>{
  check(`class R extends WeakRef {}
    for(const x of [{},Symbol(),Symbol.iterator,Array]){
      const ref=new R(x);console.log(ref.deref()===x,ref instanceof R)
    }
    for(const x of [Symbol.for('x'),null,1]){try{new WeakRef(x)}catch(e){console.log(e.name)}}
    try{WeakRef.prototype.deref.call({})}catch(e){console.log(e.name)}`,
  [...Array(4).fill("true true"),...Array(4).fill("TypeError")]);
});
test("unregister removes all matching registrations and preserves other cells",()=>{
  check(`const r=new FinalizationRegistry(()=>{}), a={}, b=Symbol(), c={};
    r.register(c,1,a);r.register(c,2,b);r.register(c,3,a);
    console.log(r.unregister(a),r.unregister(a),r.unregister(b));
    for(const f of [()=>r.register(c,c),()=>r.register(c,0,null),()=>r.unregister(Symbol.for('x')),()=>new FinalizationRegistry(1)]){
      try{f()}catch(e){console.log(e.name)}
    }`,["true false true",...Array(4).fill("TypeError")]);
});
test("weak collection identity lookup survives deletion and reinsertion",()=>{
  check(`const keys=Array.from({length:256},()=>({}));
    const m=new WeakMap(),s=new WeakSet();
    for(let i=0;i<keys.length;i++){m.set(keys[i],i);s.add(keys[i])}
    for(const k of keys){m.delete(k);s.delete(k)}
    console.log(m.has(keys[17]),s.has(keys[17]));
    m.set(keys[17],99);s.add(keys[17]);console.log(m.get(keys[17]),s.has(keys[17]),m.get({}));
  `,["false false","99 true undefined"]);
});
