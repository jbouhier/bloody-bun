import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("zip stops at shortest, supports longest padding and rejects unequal strict inputs",()=>{
  check(`const a=[[1,2],[3]];
    console.log(JSON.stringify(Iterator.zip(a).toArray()));
    console.log(JSON.stringify(Iterator.zip(a,{mode:"longest",padding:[8,9]}).toArray()));
    const it=Iterator.zip(a,{mode:"strict"});console.log(it.next().value.join());
    try{it.next()}catch(e){console.log(e.name,it.next().done)}`,["[[1,3]]","[[1,3],[2,9]]","1,3","TypeError true"]);
});
test("zipKeyed filters undefined and inherited values, returns null prototype records with symbol keys",()=>{
  check(`const s=Symbol(), sources={__proto__:{z:[3]},x:[1],y:undefined,[s]:[4,5]};
    const a=Iterator.zipKeyed(sources,{mode:"longest",padding:{x:2}}).toArray();
    console.log(Object.getPrototypeOf(a[0])===null,Object.keys(a[0]).join(),a[1].x,a[1][s],a[0]!==a[1]);`,["true x 2 5 true"]);
});
test("zipped iterators close in reverse order even on abrupt completion",()=>{
  check(`let log=[];
    function make(k){return {next(){return {value:k}},return(){log.push(k);if(k===2)throw 2;return {}}}}
    const it=Iterator.zip([make(1),make(2),make(3)]);
    try{it.return()}catch(e){console.log(e,log.join(),it.next().done)}`,["2 3,2,1 true"]);
});
