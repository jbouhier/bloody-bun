import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("year-month differences round the remaining months after whole years",()=>{
  check(`const YM=Temporal.PlainYearMonth;
    const a=new YM(2019,1),b=new YM(2021,9);
    console.log(b.since(a,{roundingIncrement:5}).toString(),a.until(b,{largestUnit:"month"}).toString());
    console.log(a.since(b,{smallestUnit:"year",roundingMode:"floor"}).toString());
    for(const opts of [null,{largestUnit:"day"},{smallestUnit:"week"},{roundingIncrement:0}]){
      try{a.until(b,opts)}catch(e){console.log(e.name)}
    }`,["P2Y5M P32M","-P3Y","TypeError","RangeError","RangeError","RangeError"]);
});
test("since keeps the receiver as calendar anchor",()=>{
  check(`const a=Temporal.PlainDate.from("2021-01-29"),b=Temporal.PlainDate.from("2021-03-28");
    console.log(a.until(b,{largestUnit:"month"}).toString(),b.since(a,{largestUnit:"month"}).toString())`,
  ["P1M28D P1M30D"]);
});
test("year-month shifts start on the first and reject smaller units",()=>{
  check(`const ym=new Temporal.PlainYearMonth(2024,3);
    console.log(ym.subtract({months:1},{overflow:"reject"}).toString());
    for (const d of [{days:1},{seconds:1},{weeks:1}]){try{ym.add(d)}catch(e){console.log(e.name)}}
    console.log(new Temporal.PlainYearMonth(275760,9).subtract({months:1}).month);`,
    ["2024-02","RangeError","RangeError","RangeError","8"]);
});

test("calendar years compare leap month codes before constraining the anniversary",()=>{
  check(`for(const [calendar,year,monthCode,other] of [["chinese",2001,"M04L","M04"],["hebrew",5784,"M05L","M06"]]){
    const a=Temporal.PlainDate.from({calendar,year,monthCode,day:1});
    const b=Temporal.PlainDate.from({calendar,year:year+(calendar==="hebrew"?-1:1),monthCode:other,day:1});
    console.log(a.until(b,{largestUnit:"years"}).toString())
  }
  const d=new Temporal.PlainDate(2024,1,1,"gregory");console.log(d.yearOfWeek,d.weekOfYear)`,["P12M","-P12M","undefined undefined"]);
});
test("month code syntax precedes year conversion and suitability follows required fields",()=>{
  check(`for(const f of [{day:1,monthCode:"L99M",year:Symbol()},{day:1,monthCode:"M99L",year:Symbol()},{monthCode:"M99L",year:2000}]){
    try{Temporal.PlainDate.from(f)}catch(e){console.log(e.name)}
  }
  const z=new Temporal.ZonedDateTime(0n,"-01:00");
  Object.defineProperty(z,"day",{get(){throw Error()}});
  console.log(Temporal.PlainDate.from(z).toString(),Temporal.PlainDateTime.from(z).toString())`,
    ["RangeError","TypeError","TypeError","1969-12-31 1969-12-31T23:00:00"]);
});

test("a shorter anniversary month leaves a remainder without mixed signs",()=>{
  check(`const date=(year,monthCode,day)=>Temporal.PlainDate.from({year,monthCode,day,calendar:"hebrew"});
    const end=date(5785,"M06",29);
    for(const d of [29,30])console.log(date(5784,"M05L",d).until(end,{largestUnit:"years"}).toString())`,["P1Y","P12M29D"]);
});
test("month-day reference years govern leap days even beyond date limits",()=>{
  check(`const MD=Temporal.PlainMonthDay;
    console.log(MD.from("-999999-10-01").toString(),MD.from({year:1000000000000004,month:2,day:29}).toString());
    console.log(MD.from("02-29").with({year:2023}).toString());
    for(const x of [MD.from("02-01"),new Temporal.PlainYearMonth(2020,1),new Temporal.PlainDate(2020,1,1)]){
      try{x.with(new Temporal.PlainDate(2022,1,2))}catch(e){console.log(e.name)}
    }`,["10-01 02-29","02-28","TypeError","TypeError","TypeError"]);
});

test("month-day strings need a representable reference date for non-ISO calendars",()=>{
  check(`
    const MD=Temporal.PlainMonthDay;
    console.log(MD.from("-999999-01-01").toString());
    for(const cal of ["gregory","chinese"]){
      try{MD.from("-999999-01-01[u-ca="+cal+"]")}catch(e){console.log(e.name)}
    }
  `,["01-01","RangeError","RangeError"])
});

test("Chinese leap month and new-year boundaries follow published civil dates",()=>{
  check(`
    for(const d of ["1987-07-26","2027-02-06","2030-02-02","2030-02-03"]){
      const v=Temporal.PlainDate.from(d).withCalendar("chinese");
      console.log(v.year,v.monthCode,v.day)
    }
  `,["1987 M06L 1","2027 M01 1","2029 M12 30","2030 M01 1"])
});

test("rare lunar leap months constrain to the regular month when the day is unavailable",()=>{
  check(`
    for(const calendar of ["chinese","dangi"]){
      const fields={calendar,monthCode:"M01L",day:29};
      console.log(Temporal.PlainMonthDay.from(fields).monthCode);
      try{Temporal.PlainMonthDay.from(fields,{overflow:"reject"})}catch(e){console.log(e.name)}
    }
  `,["M01","RangeError","M01","RangeError"])
});

test("minimum year-month compares with itself without requiring a representable first day",()=>{
  check(`
    const min=Temporal.PlainYearMonth.from({year:-271821,month:4});
    console.log(min.until(min).toString(),min.since(min).toString());
    console.log(new Temporal.PlainYearMonth(2000,4,"gregory").with({year:-271821}).year);
    try{Temporal.PlainDate.from({year:-271821,month:4,day:1})}catch(e){console.log(e.name)}
  `,["PT0S PT0S","-271821","RangeError"])
});

test("calendar month-days require a year for ordinal months and convert era fields",()=>{
  check(`
    for(const calendar of ["chinese","hebrew","islamic-civil"]){
      try{Temporal.PlainMonthDay.from({calendar,month:5,monthCode:"M04",day:1})}catch(e){console.log(e.name)}
    }
    const d=new Temporal.PlainMonthDay(5,2,"gregory");
    try{d.toPlainDate({era:"ad",eraYear:Infinity})}catch(e){console.log(e.name)}
    console.log(d.toPlainDate({era:"ad",eraYear:2024}).year)
  `,["TypeError","TypeError","TypeError","RangeError","2024"])
});

test("duration anchors preserve minimum dates and fixed units at instant limits",()=>{
  check(`
    const min="-271821-04-19";
    const blank=new Temporal.Duration();
    console.log(blank.round({largestUnit:"years",relativeTo:min}).toString(),blank.total({unit:"days",relativeTo:min}));
    console.log(Temporal.Duration.compare("PT5M",blank,{relativeTo:"+275760-09-13T00:00Z[UTC]"}));
    const dt=Temporal.PlainDateTime.from(min+"T00:00:00.001");
    for(const run of [()=>dt.equals(min),()=>dt.until(min),()=>dt.toString({smallestUnit:"second"}),
      ()=>Temporal.ZonedDateTime.from(min+"T23:00-01:00[-01:00]")]){
      try{run()}catch(e){console.log(e.name)}
    }
  `,["PT0S 0","1",...Array(4).fill("RangeError")])
});

test("zoned date clones read and validate options in order",()=>{
  check(`
    const Z=Temporal.ZonedDateTime, z=new Z(0n,"UTC");
    Z.from(z,new Proxy({},{get(o,k){console.log(k)}}));
    for(const opts of [{offset:"bad"},{disambiguation:null}])try{Z.from(z,opts)}catch(e){console.log(e.name)}
    try{console.log(new Z(8640000000000000000000n,"UTC").hoursInDay)}catch(e){console.log(e.name)}
  `,["disambiguation","offset","overflow","RangeError","RangeError","RangeError"])
});

test("subsecond differences carry across calendar boundaries",()=>{
  check(`
    const dt=new Temporal.PlainDateTime(1970,1,1);
    console.log(dt.until("1971-12-31T23:59:59.999999999",{largestUnit:"years",smallestUnit:"microseconds",roundingMode:"expand"}).toString())
  `,["P2Y"])
});

test("bounds for year-month and zoned rounding are checked even when rounding down",()=>{
  check(`
    const ym=new Temporal.PlainYearMonth(1970,1);
    console.log(ym.until("-271821-05").toString());
    const Z=Temporal.ZonedDateTime, epoch=new Z(0n,"UTC"), later=new Z(129600000000000n,"UTC");
    console.log(epoch.until(later,{smallestUnit:"days",roundingMode:"halfEven"}).toString());
    console.log(Z.from("-271821-04-19T23:00-01:00[-01:00]",{offset:"use"}).epochMilliseconds);
    for(const run of [
      ()=>ym.until("1971-01",{roundingIncrement:100000000}),
      ()=>epoch.until(later,{smallestUnit:"days",roundingIncrement:100000001}),
      ()=>new Temporal.Duration().total({relativeTo:"+275760-09-12T00:00:01Z[UTC]",unit:"day"})
    ])try{run()}catch(e){console.log(e.name)}
  `,["-P273790Y8M","P2D","-8640000000000000",...Array(3).fill("RangeError")])
});

test("zoned formatting reads options before precision validation and rounds across a DST gap",()=>{
  check(`
    const z=Temporal.ZonedDateTime.from("2024-03-10T01:59:59.999-05:00[America/New_York]");
    const seen=[];
    try{z.toString(new Proxy({smallestUnit:"month"},{get(o,k){seen.push(k);return o[k]}}))}catch(e){console.log(e.name,seen.join())}
    console.log(z.toString({smallestUnit:"second",roundingMode:"halfExpand"}))
  `,["RangeError calendarName,fractionalSecondDigits,offset,roundingMode,smallestUnit,timeZoneName","2024-03-10T03:00:00-04:00[America/New_York]"])
});

test("localized date defaults, weekday punctuation and daylight names",()=>{
  check(`
    const d=new Date(Date.UTC(2022,11,24,12));
    const options={hour:"numeric",timeZone:"UTC"};
    console.log(d.toLocaleDateString("en-US",options).includes("2022"),d.toLocaleTimeString("en-US",{year:"numeric",timeZone:"UTC"}).includes(":"));
    console.log(new Intl.DateTimeFormat("de",{weekday:"short",day:"numeric",month:"long",timeZone:"UTC"}).format(d).includes("Sa.,"));
    const z=new Temporal.ZonedDateTime(0n,"Europe/Vienna");
    console.log(z.toLocaleString("en-US",{timeZoneName:"long"}).includes("Central European Standard Time"))
  `,["true true","true","true"])
});
