import {expect,test} from "bun:test";

function check(name:string,source:string,expected:string) {
  test(name,()=>{
    const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",source],{timeout:5000});
    expect(p.stderr.toString()).toBe("");
    expect(p.stdout.toString().trim()).toBe(expected);
  })
}
check("strict tail calls preserve receiver, branch and argument effects",`
  "use strict";
  let count=0;
  const a={n:4,go(i){return i ? (count++, b.go(i-1)) : this.n}};
  const b={n:7,go(i){return i && a.go(i-1)}};
  console.log(a.go(10000),count)
`,"4 5000");
check("tail calls propagate throws and preserve outstanding cleanup",`
  "use strict";
  const events=[];
  function f(n){if(!n)throw 9;return f(n-1)}
  function g(){try{return f(2000)}catch(e){events.push(e)}finally{events.push("cleanup")}}
  g();console.log(events.join())
`,"9,cleanup");
check("return inside finally transfers control after evaluating the try block",`
  "use strict";
  function f(n){if(!n)return 23;try{return 1}finally{return f(n-1)}}
  console.log(f(2000))
`,"23");
