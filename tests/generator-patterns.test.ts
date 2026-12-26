import {expect,test} from "bun:test";

function check(source:string,expected:string[]){
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:4000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("destructuring suspends only for needed defaults and preserves assignment identity",()=>{
  check(`
    const a=[7,undefined];let x,y,calls=0;
    function* g(){const same=([x=yield 0,y=yield x]=(calls++,a));return same===a}
    const i=g();console.log(i.next().value,x,calls);console.log(i.next(4).value,y,calls);
  `,["7 7 1","true 4 1"]);
});
test("return during a nested destructuring default closes suspended iterators inside out",()=>{
  check(`
    const log=[];
    function* source(v,id){try{yield v}finally{log.push(id)}}
    function* g(){let x;for([[x=yield 1]] of source(source(source(undefined,1),2),3)){log.push(0)}}
    const i=g();console.log(i.next().value);console.log(i.return(9).value,log.join());
  `,["1","9 1,2,3"]);
});
test("computed assignment keys resume in ordinary and loop patterns",()=>{
  check(`
    const obj={};
    function* g(){({a:obj[yield "first"]}={a:2});for([obj[yield "second"]] of [[3]]){yield obj.y}}
    const i=g();console.log(i.next().value,i.next("x").value,i.next("y").value,obj.x);
  `,["first second 3 2"]);
});
test("computed class keys suspend in order without replaying earlier expressions",()=>{
  check(`let n=0;function* g(){
    class C{[(n++,yield "field")]=42;static [yield "method"](){return 7}}
    return new C().answer+C.read()
  }
  const i=g();console.log(i.next().value,i.next("answer").value,i.next("read").value,n)`,
    ["field method 49 1"]);
});
test("async yield delegation adopts thenable iterator results and rejects throwing getters",()=>{
  check(`
    async function* g(source){yield* source}
    const src=next=>({[Symbol.asyncIterator](){return {next}}});
    const a=g(src(()=>({then(resolve){resolve({value:5,done:false})}})));
    const b=g(src(()=>({get then(){throw 73}})));
    a.next().then(r=>console.log(r.value,r.done));
    b.next().catch(reason=>console.log(reason));
  `,["73","5 false"]);
});
test("return while suspended in a property key closes the iterator before taking a step",()=>{
  check(`
    const log=[],src={[Symbol.iterator](){return this},next(){log.push("next");return {value:1}},return(){log.push("return");return {}}};
    function* g(){[{}[yield "key"]]=src}
    const i=g();console.log(i.next().value,i.return(8).value,log.join())
  `,["key 8 return"]);
});
test("Array.fromAsync closes a sync generator when thenable adoption rejects",()=>{
  check(`
    let closed=0;
    function* g(){try{yield {then(ok,fail){fail(42)}}}finally{closed++}}
    Array.fromAsync(g()).catch(e=>console.log(e,closed));
  `,["42 1"]);
});
test("nested assignment defaults retain independent generator cursors",()=>{
  check(`function* g(){let x,a;[x=[a=yield 1]=[]]=[];return a+x.length}
    const i=g();console.log(i.next().value,i.next(42).value)`,["1 42"]);
});

test("reentrant async generator requests settle in FIFO order",()=>{
  check(`let it;async function* g(){it.next().then(r=>console.log("second",r.value));yield 1;yield 2}
    it=g();it.next().then(r=>console.log("first",r.value));it.next().then(r=>console.log("last",r.done))`,
    ["first 1","second 2","last true"]);
});
test("async generator return waits for a pending promise before draining next",()=>{
  check(`let resolve;const p=new Promise(r=>resolve=r);
    async function* g(){throw Error("unreachable")}const it=g();
    it.return(p).then(r=>console.log(r.value,r.done));it.next().then(r=>console.log(r.done));resolve(42)`,
    ["42 true","true"]);
});
test("a rejected async return can be handled inside the suspended generator",()=>{
  check(`async function* g(){try{yield 0}catch(e){return e.message}}
    const p=Promise.resolve(1);Object.defineProperty(p,"constructor",{get(){throw Error("broken")}});
    const it=g();it.next().then(()=>it.return(p)).then(r=>console.log(r.value,r.done))`,["broken true"]);
});

test("a rest target is resolved before iteration and closes even when next is absent",()=>{
  check(`let next=0,closed=0;
    function bad(){throw 1}
    for(const iter of [{next(){next++;return {done:true}}},{}]){
      iter.return=()=>{closed++;return {}};
      try{[...{}[bad()]]={[Symbol.iterator](){return iter}}}catch(e){console.log(e)}
    }
    console.log(next,closed)`,["1","1","0 2"]);
});
test("object spread and rest query proxy descriptors in key order after exclusions",()=>{
  check(`const p=new Proxy({a:1,b:2},{ownKeys(){return ["b","a"]},getOwnPropertyDescriptor(t,k){console.log(k);return Reflect.getOwnPropertyDescriptor(t,k)}});
    const {a,...rest}=p;console.log(rest.b);console.log({...p}.a)`,["b","2","b","a","1"]);
});

test("async generators suspend on pending yields and preserve the queue through rejection",()=>{
  check(`let resolve,reject;
    const a=new Promise(r=>resolve=r), b=new Promise((_,r)=>reject=r);
    async function* gen(){yield a;try{yield b}catch(e){yield e}return 9}
    const it=gen();const x=it.next(),y=it.next(),z=it.next();
    for(const p of [x,y,z])p.then(r=>console.log(r.value,r.done));
    resolve(1);reject(2)`,["1 false","2 false","9 true"]);
});
test("standalone await in an async generator suspends before the following statement",()=>{
  check(`let resume;let p=new Promise(r=>resume=r);
    async function* gen(){await p;console.log("resumed")}
    const it=gen();it.next().then(r=>console.log(r.done));console.log("started");resume()`,
    ["started","resumed","true"]);
});
