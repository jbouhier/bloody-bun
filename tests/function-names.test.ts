import {expect,test} from "bun:test";

const cases={
  "native function coercion uses ordinary primitive conversion":`
    console.log((""+Math.min).includes("[native code]"),(""+Object).includes("function Object"));
    Object[Symbol.toPrimitive]=hint=>"ctor:"+hint;
    console.log(""+Object,String(Object));
  `,
  "destructuring default names preserve explicit names and static methods":`
    let [arrow=()=>{},fn=function(){},gen=function*(){},cls=class {},x=class X{},y=class {static name(){}}]=[];
    console.log(arrow.name,fn.name,gen.name,cls.name,x.name,typeof y.name);`,
  "parameter defaults and nested object bindings infer the target name":`
    function check({a:{b:c=function(){}}},d=()=>{}){console.log(c.name,d.name)}
    check({a:{}});
    let x;[x=()=>{}]=[];console.log(x.name);`,
  "assignment and literal names apply only to anonymous definitions":`
    const a=()=>{},o={p:function(){},q:a};let x;x=function(){};
    console.log(a.name,o.p.name,o.q.name,x.name);
    const d=Object.getOwnPropertyDescriptor(x,"name");
    console.log(d.writable,d.configurable,d.enumerable);`,
  "anonymous class static initializers see inferred name":`
    const C=class {static label=this.name};
    console.log(C.label,C.name);`
};
for(const [name,source] of Object.entries(cases)){
  test(name,()=>{
    function run(bin:string){
      const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
      expect(p.stderr.toString()).toBe("");
      expect(p.exitCode).toBe(0);
      return p.stdout.toString();
    }
    expect(run(process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"))).toBe(run(process.execPath));
  });
}

test("toString preserves exact comments, delimiters and class bodies",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const source=`
    function /*a*/ f( x ){ return x; }
    const g=async /*hi*/ x => 'yes' /* excluded */;
    class C { static /* before */ m( ){ return 2 } }
    const o={get value( ) {return 7}};
    for(const fn of [f,g,C,C.m,Object.getOwnPropertyDescriptor(o,"value").get])console.log(fn.toString());
    console.log(Function.prototype.toString.call(Math.max).includes("[native code]"));
  `;
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual([
    "function /*a*/ f( x ){ return x; }","async /*hi*/ x => 'yes'",
    "class C { static /* before */ m( ){ return 2 } }","m( ){ return 2 }",
    "get value( ) {return 7}","true"
  ]);
});

test("binding preserves target prototype, partial arguments, length and name",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    function F(x,y,z){this.sum=x+y+z}
    const obj={},B=F.bind(obj,1).bind(null,2);
    console.log(B.name,B.length,Object.hasOwn(B,"prototype"));
    B(3);const b=new B(5);console.log(obj.sum,b.sum,b instanceof F,b instanceof B);
    console.log(Object.getPrototypeOf(B)===Object.getPrototypeOf(F));
  `],{timeout:5000});
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["bound bound F 1 false","6 8 true true","true"]);
});

test("instanceof consults the symbol hook while the intrinsic uses ordinary semantics",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    const h=Function.prototype[Symbol.hasInstance];
    const obj={[Symbol.hasInstance](x){return x===4}};
    console.log(4 instanceof obj,3 instanceof obj,h.call(obj,4));
    console.log(typeof Function.prototype,Function.prototype(),h.call(Array,[]));
    try{(()=>{}).apply(null,"abc")}catch(e){console.log(e.name)}
  `],{timeout:5000});
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["true false false","function undefined true","TypeError"]);
});

test("async functions and generators have distinct prototypes and dynamic constructors",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    for(const f of [async function(){},function*(){},async function*(){}]){
      const proto=Object.getPrototypeOf(f);
      console.log(typeof proto,proto.constructor.name,Object.getPrototypeOf(proto)===Function.prototype);
      console.log(Object.getPrototypeOf(proto.constructor)===Function);
    }
    const G=(function*(){}).constructor,A=(async function(){}).constructor;
    const f=G("x","yield x"),it=f(7);
    console.log(it.next().value,Object.getPrototypeOf(it)===f.prototype);
    console.log(await A("x","return x+2")(3));
    try{new f()}catch(e){console.log(e.name)}
  `],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual([
    "object AsyncFunction true","true","object GeneratorFunction true","true",
    "object AsyncGeneratorFunction true","true","7 true","5","TypeError"
  ]);
});

test("generator calls fall back to the intrinsic prototype for non-object prototypes",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    for(const f of [function*(){},async function*(){}]){
      const proto=Object.getPrototypeOf(f.prototype);
      f.prototype=null;
      console.log(Object.getPrototypeOf(f())===proto,typeof f().next);
    }
  `],{timeout:5000});
  expect(p.stdout.toString().trim()).toBe("true function\ntrue function");
});
test("dynamic functions preserve parameter and body comments in canonical source",()=>{
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",`
    console.log(Function("x","/*y*/y","//body").toString());
    const getter=Object.getOwnPropertyDescriptor(Iterator.prototype,Symbol.toStringTag).get;
    console.log(getter.toString());
  `]);
  expect(p.stdout.toString().trim()).toBe("function anonymous(x,/*y*/y\n) {\n//body\n}\nfunction get [Symbol.toStringTag]() { [native code] }");
});
