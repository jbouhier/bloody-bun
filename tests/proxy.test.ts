import {expect,test} from "bun:test";
const cases={
  "for-in visits prototypes lazily and skips deleted and shadowed keys":`
    const base={x:1,y:2},obj=Object.create(base);
    obj.a=0;obj.b=1;Object.defineProperty(obj,"x",{value:3});
    const log=[];
    const p=new Proxy(obj,{
      ownKeys(o){log.push("keys");return Reflect.ownKeys(o)},
      getOwnPropertyDescriptor(o,k){if(k!=="y")log.push("desc:"+k);return Reflect.getOwnPropertyDescriptor(o,k)}
    });
    for(const k in p){log.push("key:"+k);delete obj.b}
    console.log(log.join(","));
  `,
  "getOwnPropertyDescriptors observes one key enumeration including symbols":`
    const s=Symbol("s"),log=[];
    const p=new Proxy({x:1,[s]:2},{
      ownKeys(o){log.push("keys");return Reflect.ownKeys(o)},
      getOwnPropertyDescriptor(o,k){log.push(String(k));return Reflect.getOwnPropertyDescriptor(o,k)}
    });
    const d=Object.getOwnPropertyDescriptors(p);
    console.log(log.join(","),d.x.value,d[s].value);
  `,
  "integrity operations use preventExtensions, ownKeys, descriptors and definitions":`
    for(const mode of ["freeze","seal"]){
      const log=[],target={x:1};
      const p=new Proxy(target,{
        preventExtensions(o){log.push("stop");return Reflect.preventExtensions(o)},
        ownKeys(o){log.push("keys");return Reflect.ownKeys(o)},
        getOwnPropertyDescriptor(o,k){log.push("read");return Reflect.getOwnPropertyDescriptor(o,k)},
        defineProperty(o,k,d){log.push("write:"+Object.keys(d).join("/"));return Reflect.defineProperty(o,k,d)}
      });
      Object[mode](p);
      console.log(log.join(","),Object.isFrozen(target),Object.isSealed(p));
    }`,
  "forwarded proxy assignments consult the receiver descriptor before defining":`
    const log=[],obj={x:1},p=new Proxy(obj,{
      getOwnPropertyDescriptor(o,k){log.push("get:"+k);return Reflect.getOwnPropertyDescriptor(o,k)},
      defineProperty(o,k,d){log.push("set:"+k+":"+Object.keys(d).join("/"));return Reflect.defineProperty(o,k,d)}
    });
    p.x=2;p.y=3;
    console.log(log.join(","),obj.x,obj.y);`,
  "defineProperty converts the descriptor before calling the trap in canonical key order":`
    const p=new Proxy({},{get defineProperty(){console.log("trap");return (o,k,d)=>{console.log(Object.keys(d).join(),d.configurable);return true}}});
    Object.defineProperty(p,"x",{get configurable(){console.log("config");return 1},set(v){}});
    try{Object.defineProperty(p,"x",{value:1,get(){}})}catch(e){console.log(e.name)}`,
  "array sort checks and deletes missing elements through proxy traps":`
    const a=new Proxy(new Array(3),{has(t,k){console.log("has",k);return false},
      deleteProperty(t,k){console.log("delete",k);return true}});
    Array.prototype.sort.call(a);`,
  "assign processes strings before symbols and protects boxed string indices":`
    const first=Symbol("first"),second=Symbol("second"),s={};
    for(const key of [first,"a",second,"b"]){
      Object.defineProperty(s,key,{enumerable:true,get(){console.log(String(key));return 1}});
    }
    Object.assign({},s);
    try{Object.assign("x",[1])}catch(e){console.log(e.name)}
    const str=Object.assign("x",{1:"y"});console.log(str[0],str[1],Object.keys(str).join());`,
  "assign follows proxy key order, rechecks descriptors and invokes setters":`
    const a=[1,2,3],s=new Proxy({1:9,length:0},{ownKeys(){return ["length","1"]}});
    Object.assign(a,s);console.log(a.length,a.join());
    const source={get x(){delete this.y;return 7},y:8};
    const o={set x(v){console.log(v)}};Object.assign(o,source);console.log(Object.hasOwn(o,"y"));
    console.log(typeof Object.assign(false,{extra:1}));`,
  "fromEntries reads getters before key conversion and closes on error":`
    const key={toString(){console.log("key");return "a"}};
    const obj=Object.fromEntries([{get 0(){console.log(0);return key},get 1(){console.log(1);return 5}}]);
    console.log(obj.a);
    let j=0;const input={ [Symbol.iterator](){return this},next(){return {done:j++>0,value:1}},return(){console.log("closed");return {}} };
    try{Object.fromEntries(input)}catch(e){console.log(e.name)}`,
  "proxy meta traps validate results against fixed targets":`
    const t={},base={};Object.preventExtensions(t);
    const p=new Proxy(t,{getPrototypeOf:()=>base,setPrototypeOf:()=>true,isExtensible:()=>true});
    for(const f of [()=>Reflect.getPrototypeOf(p),()=>Reflect.setPrototypeOf(p,base),()=>Object.isExtensible(p),
      ()=>Object.preventExtensions(new Proxy({},{preventExtensions:()=>true}))]){
      try{f()}catch(e){console.log(e.name)}
    }
    const q=new Proxy(t,{});console.log(Object.getPrototypeOf(q)===Object.prototype,Reflect.isExtensible(q));`,
  "ownKeys rejects duplicates and hidden mandatory keys while preserving order":`
    const key=Symbol("k"),t={a:1,b:2,[key]:3};
    Object.defineProperty(t,"fixed",{value:4});
    const p=new Proxy(t,{ownKeys:()=>["b",key,"fixed","a"]});
    console.log(Object.keys(p).join(),Object.getOwnPropertyNames(p).join(),Reflect.ownKeys(p)[1]===key);
    for(const fn of [()=>["a","a"],()=>["a",key],()=>[1]]){
      try{Reflect.ownKeys(new Proxy(t,{ownKeys:fn}))}catch(e){console.log(e.name)}
    }`,
  "proxy descriptor traps enforce target invariants":`
    const t={x:1},p=new Proxy(t,{getOwnPropertyDescriptor(o,k){return {value:3,configurable:true,enumerable:true}},
      defineProperty(o,k,d){console.log(k,d.value);return false}});
    console.log(Object.getOwnPropertyDescriptor(p,"x").value,Reflect.defineProperty(p,"y",{value:4}));
    try{Object.defineProperty(p,"y",{value:8})}catch(e){console.log(e.name)}
    Object.preventExtensions(t);
    try{Object.getOwnPropertyDescriptor(p,"z")}catch(e){console.log(e.name)}`,
  "proxy in prototype chain receives the original receiver":`
    const p=new Proxy({x:1},{get(t,k,r){return r===o?12:2},has(t,k){return k==="z"}});
    const o=Object.create(p);console.log(o.x,"x" in o,"z" in o);`,
  "proxy traps receive the original receiver and symbol keys":`
    const key=Symbol("k"),t={x:2,get double(){return this.x*2},[key]:4};
    const p=new Proxy(t,{get(o,k,r){console.log("get",typeof k,r===p);return Reflect.get(o,k,r)},
      set(o,k,v,r){console.log("set",k,r===p);o[k]=v+1;return true},
      has(o,k){return k!=="x"},deleteProperty(o,k){return delete o[k]}});
    console.log(p.double,p[key]);p.x=6;console.log(t.x,"x" in p,delete p.x,"x" in t);`,
  "proxy revocation preserves callability but rejects access":`
    const pair=Proxy.revocable(function(x){return x+1},{apply(t,r,a){return t(a[0])*2}});
    console.log(pair.proxy(4));pair.revoke();pair.revoke();console.log(typeof pair.proxy);
    for(const f of [()=>pair.proxy(1),()=>pair.proxy.x,()=>new Proxy(null,{}),()=>Proxy({},{})]){
      try{f()}catch(e){console.log(e.name)}
    }`,
  "proxy traps must honor non-configurable properties":`
    const t={};Object.defineProperty(t,"x",{value:42});
    const p=new Proxy(t,{get(){return 1},has(){return false},set(){return true},deleteProperty(){return true}});
    for(const f of [()=>p.x,()=>"x" in p,()=>p.x=3,()=>delete p.x]){
      try{f()}catch(e){console.log(e.name)}
    }`,
  "proxy forwarding preserves target writes and constructor results":`
    const a=[1,2],p=new Proxy(a,{});p[0]=8;
    console.log(Array.isArray(p),p.length,a[0]);
    const C=new Proxy(function(){},{construct(t,args,n){return {x:args[0],ok:n===C}}});
    const c=new C(7);console.log(c.x,c.ok);`,
};
for (const [name,source] of Object.entries(cases)) test(name,()=>{
  function run(bin:string){
    const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.exitCode).toBe(0);
    return p.stdout.toString();
  }
  const expected=run(process.execPath);
  expect(run(process.env.BBUN??(process.platform==="win32"?"./bbun.exe":"./bbun"))).toBe(expected);
});
