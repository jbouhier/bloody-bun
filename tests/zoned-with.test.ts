import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("zoned field replacement validates offset conflicts and preserves fractional time",()=>{
  check(`const z=Temporal.ZonedDateTime.from("2024-01-31T04:05:06.007008009+01:00[+01:00]");
    console.log(z.with({month:2}).toString());
    console.log(z.with({offset:"+02:00"},{offset:"use"}).hour);
    for(const action of [()=>z.with({offset:"+02:00"},{offset:"reject"}),()=>z.with({month:2},{overflow:"reject"}),()=>z.with({timeZone:"UTC"}),()=>z.with({})]){
      try{action()}catch(e){console.log(e.name)}
    }`,["2024-02-29T04:05:06.007008009+01:00[+01:00]","3","RangeError","RangeError","TypeError","TypeError"]);
});
test("field replacement resolves skipped and repeated hours in named zones",()=>{
  check(`const Z=Temporal.ZonedDateTime;
    const fall=Z.from("2020-11-01T02:30-08:00[America/Los_Angeles]");
    console.log(fall.with({hour:1}).offset,fall.with({hour:1},{offset:"ignore"}).offset);
    const spring=Z.from("2020-03-08T01:30-08:00[America/Los_Angeles]");
    console.log(spring.with({hour:2}).hour,spring.with({hour:2},{disambiguation:"earlier"}).hour);`,
  ["-08:00 -07:00","3 1"]);
});
test("partial fields are validated before reading options",()=>{
  check(`const z=new Temporal.ZonedDateTime(0n,"UTC");
    for(const x of [new Temporal.PlainYearMonth(2024,1),new Temporal.PlainMonthDay(1,1),{day:-1}]){
      try{z.with(x,null)}catch(e){console.log(e.name)}
    }
    try{z.with(new Temporal.PlainYearMonth(2024,1))}catch(e){console.log(e.name)}`,
    ["TypeError","TypeError","RangeError","TypeError"]);
});
test("Temporal retains IANA link names and compares their primary zones",()=>{
  check(`
    const z=id=>new Temporal.ZonedDateTime(0n,id);
    console.log(z("Africa/Abidjan").equals(z("Africa/Accra")));
    console.log(z("africa/CAIRO").timeZoneId,z("Etc/GMT").timeZoneId,z("gmt").equals(z("UTC")));
    console.log(z("Asia/Calcutta").timeZoneId,z("Asia/Calcutta").equals(z("asia/kolkata")));
    console.log(new Intl.DateTimeFormat("en",{timeZone:"Etc/UTC"}).resolvedOptions().timeZone);
  `,["false","Africa/Cairo Etc/GMT true","Asia/Calcutta true","Etc/UTC"]);
});
test("historical offsets retain seconds and round only at minute precision",()=>{
  check(`
    const z=Temporal.ZonedDateTime.from("1900-01-01T12:00:00+00:09[Europe/Paris]");
    console.log(z.offset,z.toString());
    try{Temporal.ZonedDateTime.from("1900-01-01T12:00:00+00:09:00[Europe/Paris]")}catch(e){console.log(e.name)}
    const t=Temporal.ZonedDateTime.from("1919-03-30T12:00[America/Toronto]");
    const next=t.add({days:1});
    console.log(t.startOfDay().minute,t.hoursInDay,next.startOfDay().hour,next.startOfDay().minute,next.hoursInDay);
  `,["+00:09:21 1900-01-01T12:00:00+00:09[Europe/Paris]","RangeError","0 23.5 0 30 23.5"]);
});
test("duration totals round the exact ratio once and support large day increments",()=>{
  check(`
    const d=Temporal.Duration.from({hours:4000,nanoseconds:1});
    console.log(d.total("hour")===4000.0000000000005,d.negated().total("hour")===-4000.0000000000005);
    console.log(d.round({smallestUnit:"day",roundingIncrement:10000000}).days);
    console.log(d.round({smallestUnit:"day",roundingIncrement:99999999,roundingMode:"ceil"}).days);
    try{d.round({relativeTo:"2000-01-01",largestUnit:"week",smallestUnit:"day",roundingIncrement:3})}catch(e){console.log(e.name)}
  `,["true true","0","99999999","RangeError"]);
});
test("duration rounding converts relativeTo before other options and measures days in the zone",()=>{
  check(`
    const d=Temporal.Duration.from({hours:25});
    const log=[];
    const date={year:2020,month:1,day:1,get hour(){log.push("hour");return 1}};
    d.round({relativeTo:date,get roundingIncrement(){log.push("step");return 1},smallestUnit:"hour"});
    console.log(log.join(","));
    const z="2020-11-01T00:00[America/Los_Angeles]";
    const r=d.round({relativeTo:z,largestUnit:"day"});
    console.log(r.days,r.hours);
    try{d.total({unit:"hour",relativeTo:{...date,hour:Infinity}})}catch(e){console.log(e.name)}
  `,["hour,step","1 0","RangeError"]);
});
test("DST rounding uses elapsed time between calendar boundaries and reapplies the increment after carry",()=>{
  check(`
    const a=Temporal.ZonedDateTime.from("2000-05-02T02:00[America/Vancouver]");
    const b=Temporal.ZonedDateTime.from("2000-04-02T03:00[America/Vancouver]");
    console.log(a.until(b,{largestUnit:"months"}).toString());
    const relativeTo=Temporal.ZonedDateTime.from("2000-02-18T02:00[America/Vancouver]");
    const d=Temporal.Duration.from("P1M15DT11H30M");
    for(const roundingMode of ["halfExpand","halfTrunc"]) console.log(d.round({relativeTo,smallestUnit:"months",roundingMode}).toString());
    console.log(Temporal.Duration.from("PT13H").round({relativeTo:"2024-03-10T00:00[America/New_York]",largestUnit:"year",smallestUnit:"hour",roundingIncrement:12,roundingMode:"ceil"}).toString());
  `,["-P29DT23H","P2M","P1M","P1DT12H"]);
});
