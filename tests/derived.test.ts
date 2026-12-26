import {expect,test} from "bun:test";

const cases={
  "class name stays uninitialized through heritage and computed keys":`
    const X=class {};
    try{const Y=class X extends X {}}catch(e){console.log(e.name)}
    try{const Y=class X {[X](){}}}catch(e){console.log(e.name)}
    class Z { static self=Z }
    console.log(Z.self===Z,Object.getOwnPropertyDescriptor(Z,"prototype").writable);`,
  "static computed prototype definitions fail and class generator methods retain prototypes":`
    for(const f of [()=>class {static ["prototype"](){}},()=>class {static ["prototype"]=1}]){
      try{f()}catch(e){console.log(e.name)}
    }
    class C{*gen(){}}
    console.log(typeof C.prototype.gen.prototype,Object.getPrototypeOf(new C().gen())===C.prototype.gen.prototype);`,
  "error subclasses retain identity and inherited constructors":`
    class C extends TypeError {}
    const c=new C("x"); console.log(c instanceof C,c instanceof Error,c instanceof TypeError,c.message);`,
  "default parameter closures are isolated from body variables":`
    let x=3;
    function f(a=()=>x,b=4){var x=2;var b;return [a(),x,b]}
    console.log(f().join());
    try{(function(a=b,b=1){})()}catch(e){console.log(e.name)}`,

  "derived constructors enforce this initialization and object return rules":`
    class A {}
    for(const C of [class extends A{constructor(){}},class extends A{constructor(){this.x=1;super()}},
      class extends A{constructor(){super();super()}},class extends A{constructor(){super();return 3}}]){
      try{new C()}catch(e){console.log(e.name)}
    }
    class B extends A {constructor(){return {n:1}}}
    console.log(new B().n);`,
  "super returning a replacement object redirects fields and receiver":`
    class A {constructor(){return {n:2}}}
    class B extends A {x=this.n+1;constructor(){super();this.y=5}}
    const b=new B();console.log(b.x,b.y,b instanceof B);`,
  "null heritage permits an explicit object return":`
    class A extends null {constructor(){return Object.create(null)}}
    console.log(Object.getPrototypeOf(A.prototype),Object.getPrototypeOf(new A()));
    try{new (class extends null {})()}catch(e){console.log(e.name)}`,
  "native array and primitive subclasses initialize their internal slots":`
    class A extends Array{};class N extends Number{};class S extends String{};class B extends Boolean{};
    const a=new A(2);a[0]=4;
    console.log(Array.isArray(a),a.length,1 in a,a instanceof A,a instanceof Array);
    console.log(new N(4).valueOf(),new S("abc").length,new B(0).valueOf());`
};
for(const [name,source] of Object.entries(cases))test(name,()=>{
  function run(bin:string){
    const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    return p.stdout.toString();
  }
  expect(run(process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"))).toBe(run(process.execPath));
});

test("direct eval resolves private names and checks initializer syntax before executing",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    class WithPrivate {
      #x=7;
      n=eval("this.#x");
      read(){return eval("this.#x")}
    }
    const a=new WithPrivate();console.log(a.n,a.read());
    let ran=false;
    for(const code of ["ran=true;()=>arguments","ran=true;()=>super()","ran=true;this.#missing"]){
      class Base{}
      class Child extends Base { field=eval(code) }
      try{new Child()}catch(e){console.log(e.name,ran)}
    }
  `],{timeout:5000});
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["7 7","SyntaxError false","SyntaxError false","SyntaxError false"]);
});

test("deleting super evaluates the key expression without coercing its result",()=>{
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",`
    const obj={m(){delete super[key()]}};
    function key(){console.log("key");return {toString(){throw "coerced"}}}
    try{obj.m()}catch(e){console.log(e.name)}
  `],{timeout:5000});
  expect(p.stdout.toString().trim()).toBe("key\nReferenceError");
});
