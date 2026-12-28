import {expect, test} from "bun:test";

function compare(code: string) {
  const binary = process.env.BBUN ?? (process.platform === "win32" ? "./bbun.exe" : "./bbun");
  const expected = Bun.spawnSync(["bun", "-e", code]);
  const actual = Bun.spawnSync([binary, "-e", code]);
  expect(expected.exitCode).toBe(0);
  expect(actual.stderr.toString()).toBe("");
  expect(actual.exitCode).toBe(0);
  expect(actual.stdout.toString()).toBe(expected.stdout.toString());
}

test("global ASCII runs handle arbitrary lanes, partial matches and overlapping ranges", () => {
  compare(String.raw`
    for(const re of [/[A-Z]+:\d+/g,/\d+_\d+/g,/[a-f]+-[b-z]+/g,/[A-z]+_[0-9]+/g,/[0-9]+.[a-z]+/g]){
      for(let i=0;i<64;i++){
        const s="!".repeat(i)+"ABC:0123 1_2_3_4 5__6 88_9 abc-cdef-bcd AA_33 88:xy ".repeat(2)+"ZZ:8";
        const m=s.match(re);
        console.log(JSON.stringify(m),re.lastIndex,RegExp.lastMatch,RegExp.rightContext);
      }
    }
    console.log("q".repeat(101).match(/[a-z]+-[0-9]+/g));
  `);
});

test("nested JSON records keep distinct objects and restart before observable hooks", () => {
  compare(String.raw`
    const row='{"a":{"x":17,"y":"ok"},"b":{"x":-9,"y":true}}';
    const source="["+ (row+",").repeat(150)+row+"]";
    const a=JSON.parse(source);
    console.log(JSON.stringify(a)===source,a[0].a===a[1].a,a[0].a===a[0].b);
    a[1].a.x=7;
    let calls=0;
    Object.defineProperty(a[120].b,"x",{get(){calls++;return 5},enumerable:true});
    const copy=JSON.parse(JSON.stringify(a));
    console.log(calls,copy[0].a.x,copy[1].a.x,copy[120].b.x);
    a[0].a.toJSON=()=>42;
    console.log(JSON.parse(JSON.stringify(a))[0].a);
    const changed=source.slice(0,-1)+',{"a":{"x":1,"x":2},"b":[0]}]';
    console.log(JSON.parse(changed).at(-1).a.x);
    try { JSON.parse(source.slice(0,-2)+"]") } catch(e) { console.log(e.name) }
  `);
});

test("JSON pair scanner handles escapes, integer boundaries and invalid late input", () => {
  compare(String.raw`
    const prefix='['+'{"n":1234,"s":"plain"},'.repeat(200);
    for(const n of ['0','12','0099','123x','999999999999999','1000000000000000','-2','1.25','1e3']){
      try {console.log(JSON.parse(prefix+'{"n":'+n+',"s":"end"}]').at(-1).n)}
      catch(e){console.log(e.name)}
    }
    for(let i=0;i<65;i++){
      const s="a".repeat(i)+"東🙂";
      for(const tail of ["",'"',"\\","\n"]){
        const last=JSON.stringify({n:5678,s:s+tail});
        const text=prefix+last+"]";
        console.log(JSON.stringify(JSON.parse(text))===text);
      }
    }
  `);
});

test("nested field reads preserve equality, identity, integer guards and field order", () => {
  compare(String.raw`
    const ids=Array.from({length:257},(_,i)=>i);
    const tags=Array.from({length:257},(_,i)=>"x".repeat(i%65)+"🙂");
    const rows=Array.from({length:257},(_,i)=>({n:ids[i],data:{tag:tags[i],value:ids[i]}}));
    const copy=JSON.parse(JSON.stringify(rows));
    tags[14]="y".repeat(14)+"🙂";
    tags[63]="x".repeat(63)+"🙃";
    let sum=0;
    for(let i=0;i<copy.length;i++)sum+=copy[i].data.value+(copy[i].data.tag===tags[i]?3:7);
    console.log(sum,copy[0].data===copy[0].data,copy[0].data!==rows[0].data);
    for(const n of [-0,-1,0.5,999999999999999,1000000000000000,NaN,Infinity]){
      ids[110]=n;
      const a=Array.from({length:257},(_,j)=>({id:ids[j],item:{tag:tags[j],num:ids[j]}}));
      console.log(Object.is(a[110].id,n),Object.is(a[110].item.num,n),JSON.stringify(a[110]));
    }
  `);
});

test("ordinary literals preserve evaluation order, data keys and read hooks", () => {
  compare(String.raw`
    let n=0;
    const o={z:n++,9:n++,a:{n:n++},1:n++,z:n++,f:()=>42};
    console.log(JSON.stringify(o),Object.keys(o).join(),o.f.name,n);
    const p={a:n++,get hi(){return this.a},[String(n++)]:n++};
    const a=[o,,p];
    Object.setPrototypeOf(a,{get 1(){n++;return o}});
    console.log(a[-0]===o,a[1]===o,a[2].hi,a[0.5],n);
    Object.defineProperty(a,0,{get(){n++;return p}});
    console.log(a[0].hi,n,({__proto__:o}).a.n);
    const proxied=new Proxy(o,{get(target,k){return k==="z"?123:target[k]}});
    console.log(proxied.z,proxied.a.n,({"\0abc":9})["\0abc"]);
  `);
});

test("loop string reads respect UTF-16, non-integer indices and declaration scope", () => {
  compare(String.raw`
    function run(x,n) {
      let a=1,b=2,c=3;
      for(let i=0;i<n;i++){const y=Bun.escapeHTML(x);a+=y.charCodeAt(i%y.length)+y.length}
      for(let i=0;i<n;i++){const z=x;b+=z.charCodeAt(i+0.5)}
      for(let i=0;i<n;i++){const y=x;c+=y.length+y.charCodeAt(0/0)}
      console.log(a,b,c);
    }
    for(const x of ["","a","🙂東","<&>'\"","x".repeat(1024)+"🙂","\ud800&"])run(x,9);
    run("unused",0);
    let count=0;
    try {for(let i=0;i<3;i++){const x=Bun.escapeHTML(x);count+=x.length}}
    catch(e){console.log(e.name,count)}
  `);
});

test("string loop fallback preserves getters, custom methods and coercion", () => {
  compare(String.raw`
    function loop(x,api) {
      let total=0;
      for(let i=0;i<6;i++){const s=api.escapeHTML(x);total+=s.charCodeAt(i%2)+s.length}
      return total;
    }
    let hits=0;
    const api={get escapeHTML(){hits++;return Bun.escapeHTML}};
    console.log(loop("abc",api),hits);
    console.log(loop({toString(){hits++;return "<&"}},Bun),hits);
    console.log(loop("x",{escapeHTML(){hits++;return "yz"}}),hits);
    const save=String.prototype.charCodeAt;
    let result;
    try {String.prototype.charCodeAt=function(){return ++hits};result=loop("abc",Bun)}
    finally {String.prototype.charCodeAt=save}
    console.log(result,hits);
  `);
});

test("dense and sparse HTML preserve byte runs at block edges", () => {
  compare(String.raw`
    for(let pad=0;pad<129;pad++){
      const s="a".repeat(pad)+"<>'&\"".repeat(27)+"🙂&東<ab>abcd&".repeat(7)+"尾";
      console.log(Bun.escapeHTML(s));
    }
  `);
});

test("indexed string loops resume at the first missing or non-string element", () => {
  compare(String.raw`
    function run(xs,n) {
      let sum=0;
      for(let i=0;i<n;i++){const s=Bun.escapeHTML(xs[i%4]);sum+=s.length+s.charCodeAt(i%s.length)}
      return sum;
    }
    let hits=0;
    const xs=["<","東🙂","a","&"];
    console.log(run(xs,21));
    xs[2]={toString(){hits++;return "ok"}};
    console.log(run(xs,9),hits);
    delete xs[2];
    Object.setPrototypeOf(xs,{get 2(){hits++;return "a"}});
    console.log(run(xs,11),hits);
    Object.defineProperty(xs,1,{get(){hits++;return "<"}});
    console.log(run(xs,12),hits);
  `);
});

test("sequential and wrapping string sums preserve JS arithmetic and bounds", () => {
  compare(String.raw`
    function scan(x,n,start) {
      let a=start,b=start,c=start,d=start,e=start,f=start;
      for(let i=0;i<n;i++){const s=Bun.escapeHTML(x);a+=s.length+s.charCodeAt(i%s.length)}
      for(let i=0;i<n;i++){const s=x;b+=s.charCodeAt(i)}
      for(let i=0;i<n;i++){const s=x;c+=s.charCodeAt(i%s.length)+0.25}
      for(let i=0;i<n;i++){const s=x;d+=s.charCodeAt(i%s.length)+i}
      for(let i=0;i<n;i++){const s=x;e+=s.charCodeAt(i%2)+s.length}
      for(let i=0;i<n;i++){const s=x;f+=s.charCodeAt(i%s.length)+f}
      console.log(a,b,c,d,e,f);
    }
    for(const x of ["","a","<&>","東🙂","x".repeat(1023)+"&","🙂".repeat(513)])
      for(const n of [0,1,2.5,17])scan(x,n,n===17?9007199254740990:0.125);
  `);
});

test("indexed string reads cross cache limits and refresh on reentry", () => {
  compare(String.raw`
    function read(a,n) {
      let total=0,len=0,head=0;
      for(let i=0;i<n;i++){const s=Bun.escapeHTML(a[i%35]);total+=s.length+s.charCodeAt(i%s.length)}
      for(let i=0;i<n;i++){const s=Bun.escapeHTML(a[i%35]);len+=s.length}
      for(let i=0;i<n;i++){const s=a[i%35];head+=s.charCodeAt(0)}
      console.log(total,len,head);
    }
    const a=Array.from({length:35},(_,i)=>i%3?"東🙂&"+i:"'".repeat(257));
    read(a,150);
    a[1]="x";a[31]="<".repeat(256);a[32]="𐀀";
    read(a,150);
    a[2]="";read(a,150);
  `);
});
