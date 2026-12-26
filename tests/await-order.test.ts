import {expect,test} from "bun:test";

function check(name:string,source:string,expected:string) {
  test(name,()=>{
    const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",source],{timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.stdout.toString().trim()).toBe(expected);
  })
}
check("await resumes through microtasks and evaluates preceding operands once",`
  const a=[];
  async function f(){a.push("start");let n=a.push("left") + await 3; a.push(n); await null; a.push("end")}
  f().then(()=>console.log(a.join(" ")));a.push("caller");Promise.resolve().then(()=>a.push("tick"));
`,"start left caller 5 tick end");
check("pending promise resumes nested try and finally after rejection",`
  let reject;
  const p=new Promise((_,r)=>reject=r);
  async function f(){try{return await p}catch(e){return e+1}finally{await 1;console.log("cleanup")}}
  f().then(n=>console.log(n));console.log("caller");reject(41)
`,"caller\ncleanup\n42");
check("async return adopts a promise through a distinct capability",`
  const p=Promise.resolve(3);const f=async()=>p;const result=f();
  console.log(p===result);result.then(x=>console.log(x));
`,"false\n3");
check("for await waits for each async iterator result outside the caller",`
  let release, count=0;
  const source={ [Symbol.asyncIterator](){return this}, next(){
    if(count++)return {done:true};
    return new Promise(r=>release=r);
  }};
  async function read(){for await(const x of source)console.log(x)}
  read().then(()=>console.log("done"),e=>console.log(e.message));
  console.log("start");release({value:7});
`,"start\n7\ndone");
check("await using yields at block exit even for null",`
  async function f(){{await using x=null;console.log("inside")}console.log("after")}
  f();console.log("caller")
`,"inside\ncaller\nafter");
check("for await adapts synchronous iterators without blocking on a pending item",`
  let release;
  const pending=new Promise(r=>release=r);
  async function f(){for await(let v of [pending,2])console.log(v)}
  f().then(()=>console.log("done"),e=>console.log(e.message));console.log("before");release(1)
`,"before\n1\n2\ndone");
check("return waits for async disposal without blocking the caller",`
  let release;
  const resource={[Symbol.asyncDispose](){return new Promise(r=>release=r)}};
  async function f(){await using x=resource;return 7}
  f().then(v=>console.log(v),e=>console.log(e.message));console.log("caller");release()
`,"caller\n7");

check("optional chaining skips suspended keys and arguments",`
  async function run(){
    let n=0;
    console.log(undefined?.[await ++n],null?.(await ++n),n)
  }
  run()
`,"undefined undefined 0");
check("async generator completion distinguishes bare return and return with a value",`
  async function* bare(){return}
  async function* explicit(){return undefined}
  Promise.resolve().then(()=>console.log("first")).then(()=>console.log("second"));
  bare().next().then(()=>console.log("bare"));
  explicit().next().then(()=>console.log("explicit"));
`,"first\nbare\nsecond\nexplicit");
check("async generator reads queued return thenable when the yield settles",`
  async function* g(){yield 1}
  const it=g();
  Promise.resolve().then(()=>console.log("one")).then(()=>console.log("two"));
  it.next();it.return({get then(){console.log("then")}});
`,"one\nthen\ntwo");
check("yield inside with keeps the object environment across suspension",`
  function* g(){var x=1; with({x:2}){yield x;yield ++x}yield x}
  console.log([...g()].join())
`,"2,3,1");
check("for await resolves both the item and the async iterator result",`
  const log=[];
  const p=Promise.resolve(1);
  Object.defineProperty(Promise.prototype,"constructor",{get(){log.push("ctor");return Promise},configurable:true});
  (async()=>{for await(const x of [p])log.push(x);console.log(log.join())})();
`,"ctor,ctor,1,ctor");
check("a throwing sync item promise constructor rejects through the iterator result",`
  const p=Promise.resolve(1);
  Object.defineProperty(p,"constructor",{get(){throw 4}});
  Promise.resolve().then(()=>console.log(1)).then(()=>console.log(2));
  (async()=>{for await(const x of [p])console.log(x)})().catch(e=>console.log(e));
`,"1\n2\n4");
