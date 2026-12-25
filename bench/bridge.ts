// Instrument a private build. No probe callbacks are exposed by the shipped CLI.
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir,cpus} from "node:os";
import {join} from "node:path";

const dir=mkdtempSync(join(tmpdir(),"bbun-bridge-"));
try {
  for(const path of ["native","src","tools","package.blood","package.lock"])cpSync(path,join(dir,path),{recursive:true});
  const file=join(dir,"src/jsc.c");
  const source=await Bun.file(file).text();
  const probes=`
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
  await Bun.write(file,source.replace("CALLBACK(escape)",probes+"CALLBACK(escape)")
    .replace('bind_fn(ctx, "__escape", escape);',`$&
    bind_fn(ctx,"__identity",identity_probe);
    bind_fn(ctx,"__string",string_probe);
    bind_fn(ctx,"__chars",chars_probe);`));
  const build=Bun.spawnSync(["bash","tools/build.sh"],{cwd:dir});
  assert.equal(build.exitCode,0,build.stderr.toString());
  const runs=100,warmups=5,iterations=5000;
  const stages=["identity callback","string copy/release","UTF-16 access","Blood scan","public API"];
  const samples=stages.map(()=>[] as number[]);
  for(let i=-warmups;i<runs;i++){
    const script=`
      const f=[__identity,__string,__chars,__escape,Bun.escapeHTML];
      const x="alpha beta",result=[];
      function batch(fn){
        let n=0;
        for(let j=0;j<${iterations};j++){
          const y=fn(x);
          n+=y.length+y.charCodeAt(j%y.length);
        }
        return n;
      }
      for(let j=0;j<f.length;j++){
        const k=(j+${i+warmups})%f.length,fn=f[k];
        if(fn(x)!==x)throw Error();
        const check=batch(fn),start=Bun.nanoseconds();
        const total=batch(fn),elapsed=Bun.nanoseconds()-start;
        if(check!==total)throw Error();
        result[k]=elapsed/${iterations};
      }
      console.log(JSON.stringify(result));`;
    const p=Bun.spawnSync([join(dir,"bbun"),"-e",script]);
    assert.equal(p.exitCode,0,p.stderr.toString());
    const row=JSON.parse(p.stdout.toString());
    assert.equal(row.length,stages.length);
    if(i>=0)row.forEach((v:number,j:number)=>{
      assert.ok(v>0&&Number.isFinite(v));
      samples[j].push(v);
    });
  }
  const medians=samples.map(a=>{const b=a.toSorted((x,y)=>x-y);return (b[49]+b[50])/2});
  console.log(medians);
  await Bun.write(process.argv[2]??"bench/bridge.json",JSON.stringify({
    date:new Date().toISOString(),cpu:cpus()[0].model,runs,warmups,iterations,unit:"ns per call",stages,medians,samples
  },null,2)+"\n");
} finally {rmSync(dir,{recursive:true,force:true})}
