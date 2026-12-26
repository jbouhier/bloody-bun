import {expect,test} from "bun:test";
const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
function run(source:string){return Bun.spawnSync([bin,"-e",source],{timeout:3000})}

test("labelled jumps cross loops and close inner iterators",()=>{
  const p=run(`
    const log=[];
    function* items(){try{yield 1;yield 2}finally{log.push("close")}}
    end:{ outer: again: for(let i=0;i<4;i++){
      for(const j of items()){log.push(i); if(i===2)break end;continue outer}
    }log.push("miss")}
    console.log(log.join());
  `);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("0,close,1,close,2,close");
});
test("labels and regex literals start statements after declarations and blocks",()=>{
  const p=run(`{length:3000}[];{}/x/g;function f(){}/a/.test("a");class C{}/z/;console.log(({valueOf(){return 6}})/2);`);
  expect(p.stderr.toString()).toBe("");
  expect(p.stdout.toString().trim()).toBe("3");
});
test("labels are unique, local to a function and continue targets are loops",()=>{
  for(const s of ["L:L:;","L:{continue L}","L:while(false){function f(){break L}}","break missing;","L:const x=0;"]){
    expect(run(s).exitCode,s).not.toBe(0);
  }
});
test("eval preserves prior statement values across empty completions and labelled exits",()=>{
  const p=run(`
    for(const code of ["1;{};var x;","{x:42};","a:{2;break a}","for(let i=0;i<4;i++){i;continue}",
      "outer:do{for(const x of [6]){x;continue outer}}while(false)",
      "switch(1){case 1:3;case 2:break}","1;if(true){}","1;void 0;","1;try{}finally{2}"]){
      console.log(eval(code));
    }
  `);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(["1","42","2","3","6","3","undefined","undefined","undefined"]);
});
test("loop string concatenation invalidates cached parameter length and indexing",()=>{
  const p=run(`function f(x){let i=0;while(x.length<16 && ++i<6)x+=x;console.log(i,x.length,x.charCodeAt(8))}f("1")`);
  expect(p.stdout.toString().trim()).toBe("4 16 49");
});
test("labelled declarations respect module, static block and statement boundaries",()=>{
  for(const s of ["if(true) L:function f(){}","while(false) L:function f(){}","class C{static{await:0}}","L:export default 1;"]){
    expect(run(s).exitCode,s).not.toBe(0);
  }
});
test("static blocks reject await bindings while nested ordinary functions may read await",()=>{
  for(const s of ["class C{static{var await}}","class C{static{let await}}","class C{static{class await{}}}"]){
    expect(run(s).exitCode,s).not.toBe(0);
  }
  expect(run("var await=4;class C{static{function f(){return await}console.log(f())}}").stdout.toString().trim()).toBe("4");
});
test("arrow parameters inherit static block restrictions, arrow bodies retain lexical arguments rules",()=>{
  for(const s of ["class C{static{((x=await)=>0)}}","class C{x=()=>arguments}","async(x=await)=>x"]){
    expect(run(s).exitCode,s).not.toBe(0);
  }
  expect(run("class C{static{(()=>({await}))}}").exitCode).toBe(0);
});
