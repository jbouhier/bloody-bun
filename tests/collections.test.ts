import { expect, test } from "bun:test";

const cases = {
  "set operations preserve order and choose the smaller intersection operand": `
    const a=new Set([3,1,2]),b=new Set([2,3]);
    console.log([...a.intersection(b)].join(),[...a.difference(b)].join());
    console.log([...b.union(a)].join(),[...a.symmetricDifference(new Set([2,4]))].join());
    console.log(b.isSubsetOf(a),a.isSupersetOf(b),a.isDisjointFrom(b),a.size,b.size);`,
  "set-like methods read size, has, keys in order and close on short-circuit": `
    const log=[];
    const other={get size(){log.push(1);return 1},get has(){log.push(2);return ()=>true},
      get keys(){log.push(3);return ()=>({next(){return {value:9}},return(){log.push(4);return {}}})}};
    console.log(new Set([1,2]).isSupersetOf(other),log.join());`,
  "set operations skip duplicates and validate set-like sizes": `
    const a=new Set([1,2]),other={size:3,has(){return true},keys(){return [2,3,3].values()}};
    console.log([...a.symmetricDifference(other)].join());
    for(const size of [-1,NaN]){try{a.union({size})}catch(e){console.log(e.name)}}`,
  "Map iterators skip deleted entries and see additions before exhaustion": `
    const m=new Map([[1,"a"],[2,"b"]]),it=m.entries();
    console.log(it.next().value.join());
    m.delete(2);m.set(3,"c");console.log(it.next().value.join(),it.next().done);
    m.set(4,"d");console.log(it.next().done,m.size,m[Symbol.iterator]===m.entries);`,
  "Set forEach visits additions after clear and canonicalizes negative zero": `
    const s=new Set([-0,2,3]);const log=[];
    s.forEach(function(v,key,obj){log.push(1/v);if(!v){obj.clear();obj.add(4)}});
    console.log(log.join(),s.size,s.keys===s.values,[...s].join());`,
  "collection constructors consume iterables and close on invalid entries": `
    let closed=0;
    const source={[Symbol.iterator](){return {next(){return {value:1,done:false}},return(){closed++;return {}}}}};
    try{new Map(source)}catch(e){console.log(e.name,closed)}
    console.log(new Set("abca").size);`,
  "weak keys distinguish unregistered symbols and object identity": `
    const a={},b={},k=Symbol("x");
    const m=new WeakMap([[a,1],[k,2]]),s=new WeakSet([a,b,k]);
    console.log(m.get(a),m.get(k),s.has(k),s.delete(a),s.has(b),m.has(1),m.delete("k"));
    for(const v of [1,null,Symbol.for("x")]){try{s.add(v)}catch(e){console.log(e.name)}}
    console.log(m.set(b,3)===m,m.get(b),s.size);`,
  "getOrInsertComputed rechecks the map after callback changes": `
    const m=new Map([[1,undefined]]);
    console.log(m.getOrInsert(1,9),m.getOrInsert(2,3));
    console.log(m.getOrInsertComputed(3,k=>{m.set(k,0);return 5}),m.get(3),m.size);
    const w=new WeakMap(),key={};console.log(w.getOrInsert(key,7),w.getOrInsertComputed(key,()=>8));`,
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
