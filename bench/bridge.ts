import {fixtures as all,boundaryFixtures} from "./html-fixtures";
// Instrument a private build. No probe callbacks are exposed by the shipped CLI.
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir,cpus} from "node:os";
import {join} from "node:path";

// Include an output-only control that creates and releases the JSString
// without wrapping it as a JSValue. Use only fixtures that need escaping.
const output=process.argv[3]==="--output";
const fixtures=output?[all[1],...boundaryFixtures.filter(f=>f.chunk!==f.escaped)]:all;
const dir=mkdtempSync(join(tmpdir(),"bbun-bridge-"));
try {
  for(const path of ["native","src","engine","workspace.blood","tools","package.blood","package.lock"])cpSync(path,join(dir,path),{recursive:true});
  const file=join(dir,"native/src/jsc.c");
  const source=await Bun.file(file).text();
  const probes=`
extern uint64_t bb_scan_probe(const JSChar *,size_t);
static volatile uint64_t scan_result;
CALLBACK(scan_probe) {
    JSStringRef s = JSValueToStringCopy(ctx,args[0],error);
    if (!s) return JSValueMakeUndefined(ctx);
    scan_result = bb_scan_probe(JSStringGetCharactersPtr(s),JSStringGetLength(s));
    JSStringRelease(s);
    return args[0];
}
CALLBACK(escape);
CALLBACK(build_probe) {
    skip_output = 1;
    JSValueRef value = escape(ctx,fn,self,n,args,error);
    skip_output = 0;
    return value;
}
${output?`
CALLBACK(copy_probe) {
    skip_output = 2;
    JSValueRef value = escape(ctx,fn,self,n,args,error);
    skip_output = 0;
    return value;
}`:""}
CALLBACK(identity_probe) {
    return args[0];
}
CALLBACK(string_probe) {
    JSStringRef s = JSValueToStringCopy(ctx,args[0],error);
    if (!s) return JSValueMakeUndefined(ctx);
    JSStringRelease(s);
    return args[0];
}
CALLBACK(chars_probe) {
    JSStringRef s = JSValueToStringCopy(ctx,args[0],error);
    if (!s) return JSValueMakeUndefined(ctx);
    JSStringGetCharactersPtr(s);
    JSStringGetLength(s);
    JSStringRelease(s);
    return args[0];
}
`;
  const blood=join(dir,"src/html.blood");
  await Bun.write(blood,await Bun.file(blood).text()+`
@export("bb_scan_probe") pub fn scan_probe(input: [u16]) -> u64 {
    first_block(input,0)
}
`);
  await Bun.write(file,source
    .replace('uintptr_t bb_string(', 'static int skip_output;\nuintptr_t bb_string(')
    .replace('return (uintptr_t)JSStringCreateWithCharacters(s, n);',`
    if (skip_output == 1) {
        // Make the completed buffer observable to the optimizer.
        __asm__ volatile("" : : "r"(s),"r"(n) : "memory");
        return 0;
    }
    return (uintptr_t)JSStringCreateWithCharacters(s, n);`)
    .replace("JSValueRef value = JSValueMakeString(ctx, result);",output?
      "JSValueRef value = skip_output == 2 ? args[0] : JSValueMakeString(ctx, result);":"$&")
    .replace("CALLBACK(escape)",probes+"CALLBACK(escape)")
    .replace('bind_fn(ctx, "__escape", escape);',`$&
    bind_fn(ctx,"__scan",scan_probe);
    bind_fn(ctx,"__build",build_probe);
    bind_fn(ctx,"__identity",identity_probe);
    bind_fn(ctx,"__string",string_probe);
    bind_fn(ctx,"__chars",chars_probe);
    ${output?'bind_fn(ctx,"__copy",copy_probe);':""}`));
  const build=Bun.spawnSync(["bash","tools/build.sh"],{cwd:dir});
  assert.equal(build.exitCode,0,build.stderr.toString());
  const runs=100,warmups=5;
  const stages=["identity","string","characters","first block","build",...(output?["copy"]:[]),"native","public"];
  const results=fixtures.map(({name,iterations})=>({name,iterations,samples:stages.map(()=>[] as number[])}));
  for(const group of output?fixtures.map(f=>[f]):[fixtures]){
    for(let i=-warmups;i<runs;i++){
      const script=`
        const f=[__identity,__string,__chars,__scan,__build,${output?"__copy,":""}__escape,Bun.escapeHTML],result=[];
        function batch(fn,x,n){
          let sum=0;
          for(let j=0;j<n;j++){
            const y=fn(x);
            sum+=y.length+y.charCodeAt(j%y.length);
          }
          return sum;
        }
        for(const {chunk,repeats,iterations,escaped} of ${JSON.stringify(group)}){
          const x=chunk.repeat(repeats),want=escaped.repeat(repeats),row=[];
          for(let j=0;j<f.length;j++){
            const k=(j+${i+warmups})%f.length,fn=f[k];
            if(fn(x)!==(k<${stages.length-2}?x:want))throw Error(k);
            const n=k<3?Math.max(512,iterations):iterations,check=batch(fn,x,n),start=Bun.nanoseconds();
            const total=batch(fn,x,n),elapsed=Bun.nanoseconds()-start;
            if(check!==total)throw Error();
            row[k]=elapsed/n;
          }
          result.push(row);
        }
        console.log(JSON.stringify(result));`;
      const p=Bun.spawnSync([join(dir,"bbun"),"-e",script]);
      assert.equal(p.exitCode,0,p.stderr.toString());
      const rows=JSON.parse(p.stdout.toString());
      assert.equal(rows.length,group.length);
      rows.forEach((row:number[],r:number)=>{
        assert.equal(row.length,stages.length);
        row.forEach((v,j)=>{
          assert.ok(v>0&&Number.isFinite(v));
          if(i>=0)results[fixtures.indexOf(group[r])].samples[j].push(v);
        });
      });
    }
  }
  for(const row of results)console.log(row.name,...row.samples.map(a=>{
    const b=a.toSorted((x,y)=>x-y);return ((b[49]+b[50])/2).toFixed(1)
  }));
  const version=Bun.spawnSync([join(dir,"bbun"),"--version"]).stdout.toString().trim();
  await Bun.write(process.argv[2]??"bench/results/stages.json",JSON.stringify({
    date:new Date().toISOString(),cpu:cpus()[0].model,version,runs,warmups,minimumAdapterIterations:512,unit:"ns per call",stages,results
  },null,2)+"\n");
} finally {rmSync(dir,{recursive:true,force:true})}
