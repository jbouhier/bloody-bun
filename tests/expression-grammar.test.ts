import { test } from "bun:test";
import { check } from "./check-source";

test("yield without an operand before an array delimiter suspends inside spread",()=>{
  check(`class C { *f(){yield [...yield]} }
    const it=new C().f();console.log(it.next().done,...it.next([1,2]).value);
    try{eval("function* g(){void yield}")}catch(e){console.log(e.name)}`,["false 1 2","SyntaxError"]);
});

test("literal assignment targets and private super properties are early errors",()=>{
  check(`for(const src of ["true=1","(false)=0","null=2","class C {#x;f(){return super.#x}}"]){
    try{eval(src)}catch(e){console.log(e.name)}
  }`,Array(4).fill("SyntaxError"));
});

test("named expressions have immutable private names shadowed by parameters and local vars",()=>{
  check(`const f=function self(){self=1;return ()=>self};
    console.log(f()()===f,typeof self);
    const g=function self(self){self++;return self};
    const h=function self(){var self;return self};
    console.log(g(2),h());
    const k=function self(){"use strict";eval("self=3")};try{k()}catch(e){console.log(e.name)}`,
    ["true undefined","3 undefined","TypeError"]);
});

test("function expressions enforce name, parameter and body early errors",()=>{
  check(`for(const src of ["(async function await(){})","(function* yield(){})","(function eval(){'use strict'})",
    "function f(a){let a}","(async function*(a){const a=1})","function* g(a=yield){}"]){
    try{eval(src)}catch(e){console.log(e.name)}
  }`,Array(6).fill("SyntaxError"));
});

test("directive prologues scan all string statements and ignore escaped strict text",()=>{
  check(String.raw`
    try{eval('function f(){"\\1";"use strict";}')}catch(e){console.log(e.name)}
    function f(){"hint";"use strict";return this}
    function g(){"use\x20strict";return this}
    function h(){"use strict"+"";return this}
    console.log(f()===undefined,g()===globalThis,h()===globalThis)`,["SyntaxError","true true true"]);
});

test("line terminators before arrows are syntax errors",()=>{
  check(`for(const s of ["a\\n=>0","(a)/*\\n*/=>0","async (a,b)\\n=>a"]){try{eval(s)}catch(e){console.log(e.name)}}`,
    Array(3).fill("SyntaxError"));
});

test("legacy assignment to calls excludes constructors, tagged templates and dynamic import",()=>{
  check('for(const src of ["new f()=1","f`x`=1","import(\\"x\\")++","async()=>{(x=await/r/g)=>{}}"]){try{eval(src)}catch(e){console.log(e.name)}}',Array(4).fill("SyntaxError"));
});

test("yield identifiers support division and calls are invalid destructuring targets",()=>{
  check(`var yield=12,a=3,b=6,g=2;yield /a; a=5; b/g;console.log(a);
    try{eval("[f()]=[1]")}catch(e){console.log(e.name)}`,["5","SyntaxError"]);
});

test("for heads distinguish lexical declarations, grouped references and async arrows",()=>{
  check(`
    let x;for((x) of [42]){}console.log(x);
    for((x) in {a:1}){}console.log(x);
    console.log(Function("var let;let=1;for(let=2;false;){}return let")());
    for(async of=>{};false;){}
    for(const code of ["for(let x;;){var x}","for(async of []){}","for await(x of []){}"]){
      try{Function(code)}catch(e){console.log(e.name)}
    }
  `,["42","a","2",...Array(3).fill("SyntaxError")])
});

test("ordinary parameter lists reset yield context and nested arrow parameters inherit restrictions",()=>{
  check(`
    const gen=Function("var yield=23;return function*(){return (function(x=yield){return x})()}")();
    console.log(gen().next().value);
    for(const code of ["function* g(){(x=yield)=>{}}","async(a=(await)=>{})=>{}","class A extends ()=>{} {}","var a=...x=>x","function* g(){yield\\n*x}"]){
      try{Function(code)}catch(e){console.log(e.name)}
    }
  `,["23",...Array(5).fill("SyntaxError")])
});

test("escaped async is an ordinary for-of target",()=>{
  check(`var async;for(\\u0061sync of [3]){}console.log(async)`,["3"])
});

test("standalone spread is a syntax error across evaluation contexts",()=>{
  check(`for(const run of [()=>eval("..."),()=>new ShadowRealm().evaluate("...")]){
    try{run()}catch(e){console.log(e.name)}
  }`,["SyntaxError","SyntaxError"])
});

test("initial lexical loop captures predate the first condition",()=>{
  check(`
    let before,body;
    for(let x=1,save=before=()=>x;x===1 && ++x;){body=()=>x;break}
    console.log(before(),body())
  `,["1 2"])
});

test("yield delimiters, field terminators and debugger statements",()=>{
  check(`
    function* g(){return \`a\${yield}b\${4}c\`}
    const it=g();it.next();console.log(it.next(3).value);
    class A { get
      *a(){yield 42} }
    debugger;
    console.log(Object.hasOwn(new A(),"get"),new A().a().next().value);
    for(const s of ["(debugger)","function* g(){class A{static{yield}}}","for(true?0:0 in {};;){}","function* g(){for(yield 1 in {};;){}}"]){
      try{Function(s)}catch(e){console.log(e.name)}
    }
  `,["a3b4c","true 42",...Array(4).fill("SyntaxError")])
});

test("sloppy switch permits duplicate functions and var for-in initializes before its object",()=>{
  check(`
    console.log(Function("switch(0){case 0:function f(){return 1} case 1:function f(){return 2} return f()}")());
    console.log(Function("var y;for(var x=7 in y=x,{a:1}){}return y")());
    console.log(new Intl.Collator("ln",{collation:"phonetic"}).resolvedOptions().collation);
  `,["2","7","phonetic"])
});

test("ordinary identifiers named type remain assignable and field initializers reset async context",()=>{
  check(`
    var type;type=Symbol();
    console.log(typeof type,Object.getOwnPropertySymbols(new Proxy({},{ownKeys(){return [type]}}))[0]===type);
    Function("var await=3;async function f(){return class {x=await}}f().then(C=>console.log(new C().x))")()
  `,["symbol true","3"])
});
test("labelled declarations hoist in sloppy blocks and Annex B eval vars are deletable",()=>{
  check(`function test(){eval("console.log(delete f);{console.log(f()); a:b:function f(){return 9} console.log(delete f)}");return f}
    console.log(test()());{console.log(g());function g(){return 1}l:function g(){return 2}}
    for(const src of ["if(1) l:function f(){}","'use strict';l:function f(){}"]){try{eval(src)}catch(e){console.log(e.name)}}`,["true","9","false","9","2","SyntaxError","SyntaxError"]);
});
test("arrow bodies terminate before computed fields and inherit for-head in restrictions",()=>{
  check(`class C{["first"]=()=>{}
    ["second"]=async()=>{}}let c=new C;console.log(c.first.name,c.second.name);
    for(const src of ["for (x=>0 in 1;;) break;","new Object?.()","new Object?.a()"]){try{Function(src)}catch(e){console.log(e.name)}}
    Function("for (x=>(0 in {});;) break;")
  `,["first second","SyntaxError","SyntaxError","SyntaxError"]);
});
test("slash after a restricted break begins a statement and await can be a dividend",()=>{
  check(String.raw`let x=0;label:while(x)break
    /y/g.exec("y");console.log(RegExp.lastMatch);
    console.log(Function("await","r","g","return ((a=await/r/g)=>a)()")(18,3,2))
  `,["y","3"]);
});
