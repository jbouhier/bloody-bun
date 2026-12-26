import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("yield* forwards next arguments, preserves step identity and passes final value to the outer body",()=>{
  check(`let step={value:1,done:false},calls=0;
    const source={[Symbol.iterator](){return this},next(v){console.log(arguments.length,v);return ++calls===1?step:{done:true,value:2*v}}};
    function* g(){const result=yield* source;return result+1}
    const it=g();console.log(it.next(4)===step);console.log(it.next(3).value)`,["1 undefined","true","1 3","7"]);
});
test("yield* delegates throw, handles recovery and closes when throw is absent",()=>{
  check(`const iter={[Symbol.iterator](){return this},next(){return {value:1}},throw(v){return {value:v+2,done:true}},return(){console.log("close");return {}}};
    function* g(){return yield* iter}
    const a=g();a.next();console.log(a.throw(4).value);
    delete iter.throw;const b=g();b.next();try{b.throw(1)}catch(e){console.log(e.name,b.next().done)}`,["6","close","TypeError true"]);
});
test("delegating to an inner generator returns its completion value",()=>{
  check(`function* inner(){const n=yield 1;return n+1}function* outer(){return yield* inner()}
    const it=outer();console.log(it.next().value,it.next(9).value)`,["1 10"]);
});
test("async delegation preserves manual async iterator promise values",()=>{
  check(`const p=Promise.resolve(5);
    const src={[Symbol.asyncIterator](){return this},next(){return {value:p,done:false}}};
    async function* g(){yield* src}
    g().next().then(r=>console.log(r.value===p))`,["true"]);
});
test("direct eval during parameter initialization shares the parameter environment",()=>{
  check(`var x=0;
    function f(read=()=>x,b=eval("var x=3")){var x=5;return read()}
    function* g(read=()=>x){var x=9;yield read()}
    console.log(f(),g().next().value)`,["3 0"]);
});
test("lexical arguments in generator bodies stay separate from parameter defaults",()=>{
  check(`function* g(x=arguments){let arguments=5;yield x.length+arguments}
    console.log(g().next().value)`,["5"]);
});
