import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("Date parsing preserves extended years, millisecond boundaries and absent offsets",()=>{
  check(`for(const s of ["-271821-04-20T00:00:00.000Z","+275760-09-13T00:00:00.000Z","+275760-09-13T00:00:00.001Z","-000000-01-01","1970-01-01","1970-01-01T01:30:00+01:30"])console.log(Date.parse(s));
    console.log(Date.parse("2001-03-01T00:00")===new Date(2001,2,1).getTime());`,
    ["-8640000000000000","8640000000000000","NaN","NaN","0","0","true"]);
});
test("date strings round trip at whole seconds and distinguish local and UTC",()=>{
  check(`const d=new Date(0);
    console.log(d.toUTCString(),Date.prototype.toGMTString===Date.prototype.toUTCString);
    console.log(d.toDateString()+" "+d.toTimeString()===d.toString(),Date.parse(d.toString()),Date.parse(d.toUTCString()));
    console.log(new Date(NaN).toTimeString(),new Date("-000001-01-01").toUTCString().split(" ")[3]);`,
    ["Thu, 01 Jan 1970 00:00:00 GMT true","true 0 0","Invalid Date -0001"]);
});
test("Date conversion honors user hooks and generic toJSON",()=>{
  check(`const o={valueOf(){return 3},toString(){return "str"},toISOString(){return 5}},f=Date.prototype[Symbol.toPrimitive];
    console.log(f.call(o,"default"),f.call(o,"number"),Date.prototype.toJSON.call(o));
    try{f.call(o,"invalid")}catch(e){console.log(e.name)}
    console.log(Date.prototype.toJSON.call({valueOf(){return Infinity}}));`,["str 3 5","TypeError","null"]);
});
test("space-separated dates allow unpadded fields while ISO T remains strict",()=>{
  check(`console.log(Date.parse("1997-3-8 1:1:1.01")===Date.parse("1997-03-08T01:01:01.01"));
    console.log(Date.parse("1997-03-08 11:19:10-07")===Date.parse("1997-03-08T11:19:10-07:00"));
    console.log(Number.isNaN(Date.parse("1997-03-08T1:1:1")))`,["true","true","true"]);
});

test("MakeTime rounds the time component before adding the day",()=>{
  check(`console.log(Date.UTC(1970,0,1,80063993375,29,1,-288230376151711740),
    Date.UTC(1970,0,213503982336,0,0,0,-18446744073709552000))`,["29312 34447360"])
});

test("repeated offset lookups preserve the exact DST boundary and invalid dates",()=>{
  if(process.platform==="win32")return;
  const p=Bun.spawnSync([process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun"),"-e",`
    const d=new Date(NaN);
    console.log(d.getTimezoneOffset());
    for(let i=0;i<3;i++){
      d.setTime(1710053999999);const before=d.getTimezoneOffset();
      d.setTime(1710054000000);console.log(before,d.getTimezoneOffset());
    }
  `],{env:{...process.env,TZ:"America/New_York"}});
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim()).toBe("NaN\n300 240\n300 240\n300 240");
});
