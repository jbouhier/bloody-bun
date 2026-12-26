import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("display names canonicalize codes and honor fallback and language display",()=>{
  check(`function label(type,code){return new Intl.DisplayNames("en",{type}).of(code)}
    console.log(label("region","gb"),label("currency","usd"),label("script","latn"));
    console.log(label("language","en-US"),new Intl.DisplayNames("en",{type:"language",languageDisplay:"standard"}).of("en-US"));
    console.log(new Intl.DisplayNames("fr",{type:"region"}).of("DE"));
    console.log(new Intl.DisplayNames("en",{type:"region",fallback:"none"}).of("AA"),label("region","aa"));
    for(const t of ["calendar","dateTimeField","language","region","script","currency"]){
      try{label(t,"_")}catch(e){console.log(e.name)}
    }`,["United Kingdom US Dollar Latin","American English English (United States)","Allemagne","undefined AA",...Array(6).fill("RangeError")]);
});
