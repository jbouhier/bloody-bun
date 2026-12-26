import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function check(source: string, lines: string[]) {
  const bin = process.env.BBUN ?? (process.platform === "win32" ? "./bbun.exe" : "./bbun");
  const dir = mkdtempSync(join(tmpdir(), "bbun-realms-"));
  try {
    const script = join(dir, "script.js");
    const harness = join(dir, "harness.js");
    writeFileSync(script, source);
    writeFileSync(harness, "");
    const p = Bun.spawnSync([bin, "--test262", script, "default", harness, "runtime"], {timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(lines);
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
}

test("realms isolate globals and prototypes while sharing symbol identities", () => {
  check(`var x = 1;
    var a = $262.createRealm(), b = a.createRealm();
    a.evalScript("var x=2; Array.prototype.extra=3");
    b.global.x=4;
    print(x,a.global.x,b.evalScript("x"));
    print([].extra,a.evalScript("[].extra"),b.evalScript("[].extra"));
    print(Array!==a.global.Array,a.global.Array===a.global.Array,a.global.Array===a.evalScript("Array"));
    print(a.global.Symbol.iterator===Symbol.iterator,a.global.Symbol.for("a")===Symbol.for("a"));`,
  ["1 2 4","undefined 3 undefined","true true true","true true"]);
});
test("foreign calls restore the caller on success and exception", () => {
  check(`var x=1, r=$262.createRealm(), other=r.global;
    r.evalScript("var x=3");
    var f=new other.Function("g","return x+g()");
    print(f(function(){return x}),x);
    try {r.evalScript("null.x")}catch(e){print(e instanceof other.TypeError,e instanceof TypeError,x)}
    f.prototype=0;
    var a=Reflect.construct(Array,[3],f);
    print(a.length,Object.getPrototypeOf(a)===other.Array.prototype);
    print(new other.Array() instanceof other.Array);`,
  ["4 1","true false 1","3 true","true"]);
});
test("wrapped returns and errors use the wrapper realm while symbols use local prototypes",()=>{
  check(`var other=$262.createRealm().global;
    var r=new other.ShadowRealm();
    var f=r.evaluate("()=>()=>1");
    print(Object.getPrototypeOf(f())===other.Function.prototype);
    try{f({})}catch(e){print(e instanceof other.TypeError)}
    var s=r.evaluate("Symbol('ok')");
    print(s.constructor===Symbol,Object.getOwnPropertyDescriptor(Symbol.prototype,"description").get.call(s));`,
  ["true","true","true ok"]);
});

test("agents have independent globals and use a shared FIFO wait queue across views",()=>{
  check(`
    const shared=new SharedArrayBuffer(16), a=new Int32Array(shared);
    for(const label of ["first","second"]){
      $262.agent.start("var local='"+label+"';"+\`
        $262.agent.receiveBroadcast(function(buffer,id){
          const view=new Int32Array(buffer,4);
          Atomics.add(view,1,1);
          const status=Atomics.wait(view,0,0);
          $262.agent.report(local+":"+status+":"+id);
          $262.agent.leaving();
        });
      \`);
    }
    $262.agent.broadcast(shared,7);
    console.log(typeof local,a[2],Atomics.notify(a,1,1),$262.agent.getReport());
    console.log(Atomics.notify(a,1),$262.agent.getReport(),$262.agent.getReport());
  `,["undefined 2 1 first:ok:7","1 second:ok:7 null"]);
});
test("async and blocking agent waits respect timeouts and the expected value",()=>{
  check(`
    $262.agent.start(\`
      $262.agent.receiveBroadcast(async buffer=>{
        const a=new Int32Array(buffer);
        $262.agent.report(await Atomics.waitAsync(a,0,0,2).value);
        $262.agent.report(Atomics.wait(a,0,1));
        $262.agent.leaving();
      });
    \`);
    const b=new SharedArrayBuffer(4);
    $262.agent.broadcast(b);
    $262.agent.sleep(10);
    console.log($262.agent.getReport(),$262.agent.getReport(),Atomics.notify(new Int32Array(b),0));
  `,["timed-out not-equal 0"]);
});
test("module source intrinsic rejects construction and its tag checks the receiver",()=>{
  check(`const C=$262.AbstractModuleSource;
    console.log(C.name,C.length,C.prototype.constructor===C,C.prototype[Symbol.toStringTag]);
    try{new C()}catch(e){console.log(e.name)}
    try{C()}catch(e){console.log(e.name)}`,["AbstractModuleSource 0 true undefined","TypeError","TypeError"]);
});
test("global declarations have distinct lexical and object bindings",()=>{
  check(`let a=42;function f(){return a}
    console.log(Function("return f()")(),(0,eval)("a"),globalThis.f===f,"a" in globalThis);
    $262.evalScript("let inner=7; function pick(){return inner}");
    console.log(pick(),"inner" in globalThis,globalThis.pick===pick);`,["42 42 true false","7 false true"]);
});
test("a spinning agent yields until the main script releases the lock",()=>{
  check(`
    $262.agent.start(\`
      $262.agent.receiveBroadcast(buffer=>{
        const a=new Int32Array(buffer);
        while(Atomics.load(a,0)===0){}
        $262.agent.report("started");
        $262.agent.report(Atomics.wait(a,1,0));
      });
    \`);
    const b=new SharedArrayBuffer(8),a=new Int32Array(b);
    $262.agent.broadcast(b);
    console.log($262.agent.getReport());
    Atomics.store(a,0,1);
    console.log($262.agent.getReport(),Atomics.notify(a,1),$262.agent.getReport());
  `,["null","started 1 ok"]);
});
test("global scripts reject binding collisions before creating variables",()=>{
  check(`
    let lex=1; var declared=2; function f(){}
    console.log(delete f,delete declared,Object.keys(this).includes("f"));
    for(const s of ["var created; var lex","var created;let declared","var created;let lex","var created;let NaN"]){
      try{$262.evalScript(s)}catch(e){console.log(e.name,typeof created)}
    }
    $262.evalScript("var g=4");console.log(g,Object.getOwnPropertyDescriptor(this,"g").configurable);
  `,["false false true",...Array(4).fill("SyntaxError undefined"),"4 false"]);
});

test("foreign descriptors preserve the owning realm and stable function identities",()=>{
  check(`
    const other=$262.createRealm().global;
    const here=Object.getOwnPropertyDescriptor(Error.prototype,"stack");
    const there=Object.getOwnPropertyDescriptor(other.Error.prototype,"stack");
    console.log(here.get===there.get,here.set===there.set);
    console.log(there.get===Reflect.getOwnPropertyDescriptor(other.Error.prototype,"stack").get);
    console.log(typeof there.get.call(new Error("local")));
    const d=Object.getOwnPropertyDescriptor(other.Array.prototype,"map");
    console.log(d.value===other.Array.prototype.map,d.value===Array.prototype.map);
  `,["false false","true","string","true false"]);
});

test("stack assignment on a foreign prototype invokes its own setter",()=>{
  check(`
    const B=$262.createRealm().global;
    const set=Object.getOwnPropertyDescriptor(Error.prototype,"stack").set;
    try{set.call(B.Error.prototype,"value")}catch(e){console.log(e instanceof B.TypeError)}
  `,["true"]);
});

test("construction and proxy protocol failures belong to the calling realm",()=>{
  check(`
    const g=$262.createRealm().global;
    const Invalid=g.eval("0,class extends Object{constructor(){return 42}}");
    const Missing=g.eval("0,class extends Object{constructor(){}}");
    const proxy=new g.Proxy({},{get:{}});
    for(const run of [()=>new Invalid(),()=>new Missing(),()=>new g.parseInt(),()=>proxy.x]){
      try{run()}catch(e){console.log(e.constructor===globalThis[e.name],e.name)}
    }
  `,["true TypeError","true ReferenceError","true TypeError","true TypeError"])
});

test("host collection reclaims weak table holes without disturbing surviving entries",()=>{
  check(`
    const a={},b={},c={},m=new WeakMap([[a,1],[b,2],[c,3]]),s=new WeakSet([a,b,c]);
    m.delete(a);s.delete(b);$262.gc();
    console.log(m.has(a),m.get(b),m.get(c),s.has(a),s.has(b),s.has(c));
    m.set(a,4);s.add(b);$262.gc();console.log(m.get(a),s.has(b))
  `,["false 2 3 true false true","4 true"])
});

test("source-phase host modules have a stable identity and the abstract module prototype",()=>{
  check(`
    import.source("<module source>").then(async m=>{
      const p=Object.getPrototypeOf(m);
      console.log(m===await import.source("<module source>"),Object.getPrototypeOf(p)===$262.AbstractModuleSource.prototype)
    });
  `,["true true"])
});
test("inherited foreign DataView accessors and methods throw in their defining realm",()=>{
  check(`const g=$262.createRealm().global;
    const o=Object.create(g.eval("new DataView(new ArrayBuffer(8))"));
    for(const f of [()=>o.getUint8(0),()=>o.buffer])try{f()}catch(e){console.log(e instanceof g.TypeError,e instanceof TypeError)}`,["true false","true false"]);
});
