import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("DateTimeFormat handles plain civil values without moving the date across zones",()=>{
  check(`const d=new Temporal.PlainDate(2024,3,26);
    const fmt=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York"});
    console.log(fmt.format(d),d.toLocaleString("en",{dateStyle:"long"}));
    console.log(fmt.format(new Temporal.PlainTime(13,4,5)),fmt.format(0));
    const m=d.withCalendar("gregory").toPlainYearMonth();
    console.log(m.toLocaleString("en"),d.withCalendar("islamic-tbla").toLocaleString("en-u-ca-islamic-tbla",{dateStyle:"long"}).includes("Ramadan"));
    try{d.toPlainYearMonth().toLocaleString("en")}catch(e){console.log(e.name)}`,
    ["3/26/2024 March 26, 2024","1:04:05 PM 12/31/1969","3/2024 true","RangeError"]);
});
test("zoned locale formatting keeps its zone and rejects replacements",()=>{
  check(`const x=new Temporal.ZonedDateTime(0n,"+01:00");
    console.log(x.toLocaleString("en"));
    try{x.toLocaleString("en",{timeZone:"UTC"})}catch(e){console.log(e.name)}
    try{new Intl.DateTimeFormat("en").format(x)}catch(e){console.log(e.name)}`,
    ["1/1/1970, 1:00:00 AM GMT+1","TypeError","TypeError"]);
});
test("Date and Instant share style, era and time zone options",()=>{
  check(`const date=new Date(0),instant=new Temporal.Instant(0n);
    for(const opts of [{dateStyle:"full"},{era:"long"},{hour:"numeric",minute:"numeric",timeZoneName:"short"}]){
      opts.timeZone="UTC";
      console.log(date.toLocaleString("en",opts)===instant.toLocaleString("en",opts));
    }
    console.log(date.toLocaleDateString("en",{timeZone:"UTC"}),date.toLocaleTimeString("en",{timeZone:"UTC"}));
  `,["true","true","true","1/1/1970 12:00:00 AM"]);
});
test("calendar aliases are canonicalized in Temporal constructors",()=>{
  check('console.log(new Temporal.PlainDate(2024,7,2,"ethiopic-amete-alem").calendarId)',["ethioaa"]);
});
test("Chinese and Dangi leap month reference years include future dates and constrained months",()=>{
  check(`for(const calendar of ["chinese","dangi"]){
    const md=(monthCode,day)=>Temporal.PlainMonthDay.from({calendar,monthCode,day});
    console.log(...["M09L","M10L","M11L"].map(c=>md(c,29).toString().slice(0,4)),md("M12L",29).monthCode,md("M09L",30).monthCode);
  }`,["2014 1984 2034 M12 M09","2014 1984 2034 M12 M09"]);
});
