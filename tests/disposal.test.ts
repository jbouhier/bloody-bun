import {expect,test} from "bun:test";

function check(name:string,source:string,expected:string[]) {
  test(name,()=>{
    const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
    const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
  });
}

check("moving a stack transfers captured methods and preserves reverse order",`
  const a=new DisposableStack(),o={x:2,[Symbol.dispose](){console.log(this.x)}};
  console.log(a.use(o)===o,a.adopt(4,x=>console.log(x)));
  o[Symbol.dispose]=null;
  a.defer(()=>console.log("last"));
  const b=a.move();console.log(a.disposed,b.disposed);
  a.dispose();b[Symbol.dispose]();b.dispose();
  try{a.use(null)}catch(e){console.log(e.name)}
`,["true 4","true false","last","4","2","ReferenceError"]);

check("cleanup continues through failures and preserves thrown values",`
  const a=new DisposableStack();
  a.defer(()=>{throw 1});a.defer(()=>{throw 2});a.defer(()=>{throw undefined});
  try{a.dispose()}catch(e){
    console.log(e instanceof SuppressedError,e.error,e.suppressed.error,e.suppressed.suppressed);
  }
`,["true 1 2 undefined"]);

check("async cleanup waits between callbacks and falls back to synchronous dispose",`
  let finish;
  const a=new AsyncDisposableStack();
  a.use({[Symbol.dispose](){console.log("sync")}});
  a.defer(()=>new Promise(r=>{finish=r}));
  const p=a.disposeAsync();console.log(a.disposed,typeof finish);
  finish();await p;console.log("done");
`,["true function","sync","done"]);

check("async cleanup chains rejections and rejects invalid receivers",`
  const a=new AsyncDisposableStack();
  a.defer(()=>Promise.reject(1));a.defer(()=>Promise.reject(2));
  try{await a.disposeAsync()}catch(e){console.log(e instanceof SuppressedError,e.error,e.suppressed)}
  const p=a.disposeAsync.call({});
  try{await p}catch(e){console.log(e.name)}
`,["true 1 2","TypeError"]);

check("using disposes block resources on return before finally",`
  function f(){
    try {
      using x={[Symbol.dispose](){console.log("first")}},y={[Symbol.dispose](){console.log("second")}};
      return 42;
    } finally {console.log("finally")}
  }
  console.log(f());
`,["second","first","finally","42"]);

check("using suppresses the original error and cleans up after failed registration",`
  try {
    using a={[Symbol.dispose](){throw "cleanup"}};
    using b={};
  }catch(e){console.log(e instanceof SuppressedError,e.error,e.suppressed instanceof TypeError)}
`,["true cleanup true"]);

check("await using waits for asynchronous disposal in mixed blocks",`
  async function f(){
    using x={[Symbol.dispose](){console.log("first")}};
    await using y={[Symbol.asyncDispose](){return Promise.resolve().then(()=>console.log("second"))}};
    console.log("body");
  }
  await f();console.log("done");
`,["body","second","first","done"]);

check("subclasses move resources to a base stack and respect newTarget",`
  class Child extends DisposableStack {}
  const c=new Child();c.defer(()=>console.log("done"));
  const moved=c.move();
  console.log(moved instanceof Child,moved instanceof DisposableStack);
  moved.dispose();
  function Other(){}
  console.log(Reflect.construct(AsyncDisposableStack,[],Other) instanceof Other);
`,["false true","done","true"]);

check("async expressions and arrows parse await using in their own scope",`
  const f=async function(){await using x={[Symbol.dispose](){console.log("function")}}};
  const g=async ()=>{await using x={[Symbol.asyncDispose](){console.log("arrow")}}};
  await f();await g();
`,["function","arrow"]);
check("for-of disposes per iteration before continuing or closing the iterator",`
  const log=[];
  function* items(){try{for(let i=1;i<=3;i++){yield {i,[Symbol.dispose](){log.push("d"+i)}}}}finally{log.push("closed")}}
  for(using item of items()){log.push(item.i);if(item.i===1)continue;break}
  console.log(log.join())`,["1,d1,2,d2,closed"]);
check("await using waits between iterations",`
  async function f(){
    let done=0;
    const item={async [Symbol.asyncDispose](){await 0;done++}};
    for(await using x of [item,item]){console.log(done)}
    console.log(done)
  } f()`,["0","1","2"]);
check("loop bindings shadow the outer environment while evaluating the source",`
  const x=[1];try{for(let x of x){}}catch(e){console.log(e.name)}
  try{for(let [a=b,b] of [[undefined,1]]){}}catch(e){console.log(e.name)}`,["ReferenceError","ReferenceError"]);

check("for head resources survive iterations and dispose on break, return and failed initialization",`
  const r={ [Symbol.dispose](){console.log("closed")} };
  for(using x=r;;){console.log("body");break}
  function f(){for(using y=r;;)return 3}console.log(f());
  try{for(using a=r,b=1;;){}}catch(e){console.log(e.name)}
  for(using of=null;;)break;
`,["body","closed","closed","3","closed","TypeError"]);

check("async loops dispose head bindings after break and failed initialization",`
  const r={[Symbol.asyncDispose](){console.log("closed")}};
  async function f(){
    for(await using x=r;;){await 0;break}
    try{for(await using x=r,y=1;;){}}catch(e){console.log(e.name)}
  }
  f().then(()=>console.log("done"))
`,["closed","closed","TypeError","done"]);
