import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("Instant preserves nanoseconds and floors negative epoch milliseconds",()=>{
  check(`
    const I=Temporal.Instant,a=new I(-1n),b=I.fromEpochMilliseconds(-1);
    console.log(a.epochMilliseconds,String(a.epochNanoseconds),String(b.epochNanoseconds),a.toJSON());
    console.log(I.compare(a,b),I.from(a)!==a,a.equals(I.fromEpochNanoseconds(-1n)),a instanceof I);
    console.log(Object.prototype.toString.call(a),JSON.stringify(a));
  `,["-1 -1 -1000000 1969-12-31T23:59:59.999999999Z","1 true true true",'[object Temporal.Instant] "1969-12-31T23:59:59.999999999Z"']);
});

test("Instant enforces exact boundaries and constructor conversion",()=>{
  check(`
    const I=Temporal.Instant,max=8640000000000000000000n;
    console.log(new I(max).toString(),new I(-max).toString());
    for(const f of [()=>new I(max+1n),()=>new I(-max-1n),()=>I(0n),()=>new I(1),
      ()=>I.fromEpochMilliseconds(.5),()=>new I(1n).valueOf()]){
      try{f()}catch(e){console.log(e.name)}
    }
  `,["+275760-09-13T00:00:00Z -271821-04-20T00:00:00Z","RangeError","RangeError","TypeError","TypeError","RangeError","TypeError"]);
});

test("Instant converts numeric offsets, fractional seconds and leap seconds",()=>{
  check(`
    const I=Temporal.Instant;
    for(const s of ["2024-02-29T23:10:01.000000123-02:30","19700101T0100+01","2016-12-31T23:59:60Z",
      "2023-02-29T00:00Z","2024-12-01T00:00","2024-01-01T00:00:00.0123456789Z"]){
      try{console.log(I.from(s).toString())}catch(e){console.log(e.name)}
    }
  `,["2024-03-01T01:40:01.000000123Z","1970-01-01T00:00:00Z","2016-12-31T23:59:59Z","RangeError","RangeError","RangeError"]);
});

test("Instant rounds relative to midnight and supports half-even ties",()=>{
  check(`
    const I=Temporal.Instant;
    console.log(new I(-1n).round("seconds").toString());
    for(const v of [-15n,-5n,5n,15n]){
      const a=new I(v);
      console.log(String(a.round({smallestUnit:"nanosecond",roundingIncrement:10,roundingMode:"halfEven"}).epochNanoseconds));
    }
    try{new I(0n).round({smallestUnit:"hour",roundingIncrement:5})}catch(e){console.log(e.name)}
  `,["1970-01-01T00:00:00Z","-20","0","0","20","RangeError"]);
});

test("Instant formatting handles precision, carries and fixed offsets",()=>{
  check(`
    const a=new Temporal.Instant(-1n);
    console.log(a.toString({smallestUnit:"minute"}));
    console.log(a.toString({fractionalSecondDigits:3,roundingMode:"ceil"}));
    console.log(a.toString({timeZone:"+01:30",smallestUnit:"microsecond"}));
    console.log(a.toString({timeZone:"UTC",fractionalSecondDigits:0}));
  `,["1969-12-31T23:59Z","1970-01-01T00:00:00.000Z","1970-01-01T01:29:59.999999+01:30","1969-12-31T23:59:59+00:00"]);
});

test("Duration reads fields in order, normalizes zero, checks signs and combines subseconds",()=>{
  check(`
    const D=Temporal.Duration,d=D.from({get seconds(){console.log("s");return -1},get hours(){console.log("h");return -2},nanoseconds:-1000000001});
    console.log(d.sign,d.blank,d.toJSON(),d.abs().toString(),d.negated().seconds,d.with({hours:0}).hours);
    console.log(new D().blank,new D().toJSON(),D.from("P1Y2M3W4DT1.5H").toJSON());
    for(const f of [()=>new D(1,-2),()=>D.from({}),()=>D.from({hours:1.2}),()=>new D(4294967296)]){
      try{f()}catch(e){console.log(e.name)}
    }
  `,["h","s","-1 false -PT2H2.000000001S PT2H2.000000001S 1 0","true PT0S P1Y2M3W4DT1H30M","RangeError","TypeError","RangeError","RangeError"]);
});

test("Instant uses exact duration arithmetic across the epoch",()=>{
  check(`
    const a=new Temporal.Instant(-1n),b=a.add("PT1.000000002S");
    console.log(String(b.epochNanoseconds),a.until(b).toString(),a.since(b).toString());
    console.log(b.subtract({nanoseconds:1000000002}).equals(a));
    const d=Temporal.Duration.from("-PT1.25M");
    console.log(d.seconds,d.total("seconds"),d.add("PT16S").toString());
    try{a.add({days:1})}catch(e){console.log(e.name)}
  `,["1000000001 PT1.000000002S -PT1.000000002S","true","-15 -75 -PT59S","RangeError"]);
});

test("PlainDate balances leap years, ISO weeks and extended years",()=>{
  check(`
    const D=Temporal.PlainDate,d=new D(2021,1,1),l=D.from("2024-02-29");
    console.log(d.dayOfWeek,d.weekOfYear,d.yearOfWeek,l.dayOfYear,l.daysInYear,l.inLeapYear);
    console.log(l.monthCode,l.daysInMonth,l.calendarId,l.toJSON(),new D(-1,12,31).toString());
    console.log(D.compare(d,l),D.from(l)!==l,l.equals("2024-02-29"));
    try{new D(1900,2,29)}catch(e){console.log(e.name)}
  `,["5 53 2020 60 366 true","M02 29 iso8601 2024-02-29 -000001-12-31","-1 true true","RangeError"]);
});

test("PlainDate constrains month-end arithmetic and honors overflow rejection",()=>{
  check(`
    const D=Temporal.PlainDate,d=D.from({year:2024,monthCode:"M01",day:31});
    const b=d.add({months:1});
    console.log(b.toString(),b.with({year:2023}).toString(),b.subtract("P1W").toJSON());
    console.log(d.until(b).toString(),b.since(d).days,b.add({hours:47}).toString());
    try{d.add({months:1},{overflow:"reject"})}catch(e){console.log(e.name)}
    try{D.from({year:2024,monthCode:"M03",month:2,day:5})}catch(e){console.log(e.name)}
  `,["2024-02-29 2023-02-28 2024-02-22","P29D 29 2024-03-01","RangeError","RangeError"]);
});

test("PlainTime constrains property bags, validates strings and wraps midnight",()=>{
  check(`
    const T=Temporal.PlainTime,t=new T(23,59,59,999,999,999);
    console.log(t.toJSON(),t.add({nanoseconds:1}).toString(),t.round("second").toString());
    console.log(T.from({hour:25,minute:-1}).toString(),T.from("T123456.007008009").microsecond);
    console.log(t.with({hour:0}).toString(),T.from("12:30").until("13:45").toString());
    for(const f of [()=>T.from("25:00"),()=>new T(0,60),()=>T.from({hour:24},{overflow:"reject"}),()=>T.from({})]){
      try{f()}catch(e){console.log(e.name)}
    }
  `,["23:59:59.999999999 00:00:00 00:00:00","23:00:00 8","00:59:59.999999999 PT1H15M","RangeError","RangeError","RangeError","TypeError"]);
});

test("Temporal subclasses inherit native fields and return base types from factories",()=>{
  check(`
    class Child extends Temporal.Instant {}
    class Clock extends Temporal.PlainTime {}
    const i=new Child(5n),t=new Clock(14,3);
    console.log(i instanceof Child,String(i.epochNanoseconds),Child.from(i) instanceof Child,t instanceof Clock,t.hour);
  `,["true 5 false true 14"]);
});

test("PlainDateTime combines civil dates and times without losing nanoseconds",()=>{
  check(`
    const D=Temporal.PlainDateTime,t=new D(2024,2,29,23,59,59,999,999,999);
    const u=t.add({nanoseconds:1});
    console.log(t.dayOfYear,t.toPlainDate().toString(),t.toPlainTime().toString(),u.toString());
    console.log(t.until(u).toJSON(),u.subtract("PT0.000000001S").equals(t),D.compare(t,u));
    console.log(t.withPlainTime("12:34").toJSON(),t.round("minute").toJSON());
    console.log(D.from({year:2023,month:2,day:29,hour:4}).toString());
    console.log(Temporal.PlainDate.from("2020-02-29").toPlainDateTime("13:00").hour);
  `,["60 2024-02-29 23:59:59.999999999 2024-03-01T00:00:00","PT0.000000001S true -1","2024-02-29T12:34:00 2024-03-01T00:00:00","2023-02-28T04:00:00","13"]);
});

test("PlainYearMonth constrains missing days and adds calendar units",()=>{
  check(`
    const Y=Temporal.PlainYearMonth,a=Y.from("2024-02"),b=a.add({years:1,months:11});
    console.log(a.daysInMonth,a.inLeapYear,b.toJSON(),a.until(b).toJSON(),a.toPlainDate({day:31}).toString());
    console.log(a.with({monthCode:"M03"}).toJSON(),Y.compare(a,b),a.equals("2024-02"));
  `,["29 true 2026-01 P1Y11M 2024-02-29","2024-03 -1 true"]);
});

test("PlainMonthDay uses reference year 1972 for leap dates",()=>{
  check(`
    const m=Temporal.PlainMonthDay.from("--02-29");
    console.log(m.monthCode,m.day,m.toString(),m.toPlainDate({year:2023}).toJSON());
    const d=new Temporal.PlainDate(2000,2,29);
    console.log(d.toPlainMonthDay().equals(m),d.toPlainYearMonth().toString());
    try{new Temporal.PlainMonthDay(2,30)}catch(e){console.log(e.name)}
  `,["M02 29 02-29 2023-02-28","true 2000-02","RangeError"]);
});

test("ZonedDateTime keeps its instant when changing fixed offsets",()=>{
  check(`
    const a=new Temporal.ZonedDateTime(-1n,"+05:30"),b=a.withTimeZone("UTC");
    console.log(a.toString(),a.offsetNanoseconds,a.timeZoneId,a.hour,a.nanosecond);
    console.log(b.toJSON(),a.toInstant().equals(b.toInstant()),a.equals(b),a.hoursInDay);
    console.log(a.startOfDay().toPlainTime().toString(),a.toPlainDateTime().toString());
    console.log(new Temporal.Instant(0n).toZonedDateTimeISO("-03:00").toString());
    try{new Temporal.ZonedDateTime(0n,"+24:00")}catch(e){console.log(e.name)}
  `,["1970-01-01T05:29:59.999999999+05:30[+05:30] 19800000000000 +05:30 5 999","1969-12-31T23:59:59.999999999+00:00[UTC] true false 24","00:00:00 1970-01-01T05:29:59.999999999","1969-12-31T21:00:00-03:00[-03:00]","RangeError"]);
});

test("Temporal.Now reports current wall clock time",()=>{
  check(`
    const a=Date.now(),b=Temporal.Now.instant(),c=Date.now();
    console.log(a<=b.epochMilliseconds,b.epochMilliseconds<=c,Temporal.Now.plainDateISO("UTC") instanceof Temporal.PlainDate);
    console.log(Temporal.Now.zonedDateTimeISO("+02").offset,Temporal.Now.plainTimeISO("UTC") instanceof Temporal.PlainTime);
  `,["true true true","+02:00 true"]);
});

test("named time zones adjust wall time and day length across daylight saving",()=>{
  check(`
    const Z=Temporal.ZonedDateTime,z="America/New_York";
    const a=Z.from("2024-03-09T12:00[America/New_York]"),b=a.add({days:1});
    console.log(a.offset,b.offset,b.hour,b.hoursInDay,String((b.epochNanoseconds-a.epochNanoseconds)/3600000000000n));
    console.log(a.add({hours:24}).hour,a.getTimeZoneTransition("next").toInstant().toString());
    const gap=Z.from("2024-03-10T02:30[America/New_York]"),repeat=Z.from("2024-11-03T01:30[America/New_York]");
    console.log(gap.hour,gap.offset,repeat.offset,repeat.hoursInDay);
    try{new Z(0n,"../etc/passwd")}catch(e){console.log(e.name)}
  `,["-05:00 -04:00 12 23 23","13 2024-03-10T07:00:00Z","3 -04:00 -04:00 25","RangeError"]);
});

test("Temporal annotations reject critical duplicates and ambiguous times",()=>{
  check(`
    const T=Temporal;
    for(const f of [()=>T.Instant.from("2020-01-01T00Z[U-CA=iso8601]"),()=>T.PlainTime.from("12:00[!foo=x]"),
      ()=>T.PlainDate.from("2024-01-01[!u-ca=iso8601][u-ca=iso8601]"),()=>T.PlainTime.from("0229"),
      ()=>T.PlainDateTime.from({year:2020,monthCode:5,day:1})]){
      try{f()}catch(e){console.log(e.name)}
    }
    console.log(T.PlainTime.from("T0229").toString(),T.PlainDate.from("2020-02-29[UTC][foo=x]").day);
  `,["RangeError","RangeError","RangeError","RangeError","TypeError","02:29:00 29"]);
});

test("Temporal conversion respects bracketed offsets, brands and Date range",()=>{
  check(`
    const i=new Date(1).toTemporalInstant();
    console.log(String(i.epochNanoseconds),i.toString({timeZone:"2021-08-19T17:30-07:00[+01:30]"}));
    const z=new Temporal.PlainDate(2024,1,1).toZonedDateTime({timeZone:"-04:00",plainTime:"08:30"});
    console.log(z.toInstant().toString(),z.toPlainDateTime().toZonedDateTime("UTC").hour);
    for (const f of [()=>new Date(NaN).toTemporalInstant(),()=>z.toPlainTime().with(z)]){
      try{f()}catch(e){console.log(e.name)}
    }
    console.log(typeof i.toLocaleString(),typeof z.toPlainTime().toLocaleString());
  `,["1000000 1970-01-01T01:30:00.001+01:30","2024-01-01T12:30:00Z 8","RangeError","TypeError","string string"]);
});

test("duration rounding balances signed fixed-length units without floating point ties",()=>{
  check(`
    const D=Temporal.Duration;
    console.log(D.from("PT59.5S").round({largestUnit:"minutes",smallestUnit:"second"}).toString());
    console.log(D.from("-PT1.5S").round("second").toString());
    console.log(D.from("PT25H").round({largestUnit:"day"}).toString());
    console.log(D.from("PT1H36M").round({smallestUnit:"minute",roundingIncrement:15}).toString());
    console.log(String(Temporal.Now),String(D.from("PT2H")));
  `,["PT1M","-PT2S","P1DT1H","PT1H30M","[object Temporal.Now] PT2H"]);
});

test("date-time rounding supports full days and calendar differences",()=>{
  check(`
    const D=Temporal.PlainDateTime,a=D.from("2024-01-31T13:00"),b=D.from("2024-03-01T12:00");
    console.log(a.round("day").toString(),a.until(b,{largestUnit:"month"}).toString());
    console.log(a.until(b,{largestUnit:"hour"}).toString(),a.until(b,{smallestUnit:"day"}).toString());
    console.log(a.toPlainDate().until(b.toPlainDate(),{largestUnit:"month"}).toString());
  `,["2024-02-01T00:00:00 P1MT23H","PT719H P29D","P1M1D"]);
});

test("Temporal boundaries use the correct range for months, dates and zoned rounding",()=>{
  check(`
    const T=Temporal;
    console.log(new T.PlainYearMonth(-271821,4).toString(),new T.PlainYearMonth(275760,9,"iso8601",30).toJSON());
    for(const f of [()=>new T.PlainDate(-271821,4,1),()=>new T.PlainDate(2024,1,1,"İSO8601"),
      ()=>new T.ZonedDateTime(8640000000000000000000n,"UTC").round("day")]){
      try{f()}catch(e){console.log(e.name)}
    }
  `,["-271821-04 +275760-09","RangeError","RangeError","RangeError"]);
});

test("calendar field requirements are checked before partial-date conversion",()=>{
  check(`
    for(const calendar of ["gregory","hebrew"]){
      try{Temporal.PlainMonthDay.from({calendar,month:1,day:3})}catch(e){console.log(e.name)}
    }
    for(const fields of [{era:"ce"},{eraYear:2020}]){
      try{Temporal.PlainYearMonth.from({calendar:"gregory",year:2020,month:3,...fields})}catch(e){console.log(e.name)}
    }
  `,["TypeError","TypeError","TypeError","TypeError"]);
});

test("plain dates reject time styles in locale formatting",()=>{
  check(`
    const d=new Temporal.PlainDate(2020,5,2);
    try{d.toLocaleString("en",{dateStyle:"full",timeStyle:"full"})}catch(e){console.log(e.name)}
  `,["TypeError"]);
});

test("locale methods reject incompatible receivers and handle invalid dates",()=>{
  check(`
    for(const fn of [Date.prototype.toLocaleString,Date.prototype.toLocaleTimeString,
      Date.prototype.toLocaleDateString,BigInt.prototype.toLocaleString,Number.prototype.toLocaleString]){
      try{fn.call(false)}catch(e){console.log(e.name)}
    }
    console.log(new Date(NaN).toLocaleString());
    console.log(new Date(0).toLocaleString("en-US",{timeZone:"UTC"}));
    console.log((12345678901234567890n).toLocaleString("en-US"),(12345).toLocaleString("en-US",{useGrouping:false}));
  `,["TypeError","TypeError","TypeError","TypeError","TypeError","Invalid Date","1/1/1970, 12:00:00 AM","12,345,678,901,234,567,890 12345"]);
});

test("Instant and Date honor individual English date fields in UTC",()=>{
  check(`
    const d=new Date(0),i=Temporal.Instant.fromEpochMilliseconds(0);
    for(const o of [{year:"numeric"},{month:"long"},{weekday:"long"},{fractionalSecondDigits:3}]){
      o.timeZone="UTC";
      console.log(d.toLocaleString("en",o),i.toLocaleString("en",o))
    }
  `,["1970 1970","January January","Thursday Thursday","000 000"]);
});

test("calendar conversion recognizes ISO date, time, partial dates and internal calendar slots",()=>{
  check(`const d=new Temporal.PlainDate(2024,2,29);
    Object.defineProperty(d,"calendarId",{get(){throw 1}});
    for(const calendar of [d,"2020-05","--02-29","23:59:60","1976-11-18T15:23:30+02:00[u-ca=ISO8601]"]){
      console.log(Temporal.PlainDate.from({year:2024,month:3,day:1,calendar}).calendarId)
    }
    for(const f of [()=>new Temporal.PlainDate(2024,2,1,d),()=>d.withCalendar("2020-13-99"),()=>d.withCalendar("12:30[u-ca=unknown]")]){
      try{f()}catch(e){console.log(e.name)}
    }`,["iso8601","iso8601","iso8601","iso8601","iso8601","TypeError","RangeError","RangeError"]);
});

test("zoned differences separate elapsed hours from calendar days",()=>{
  check(`const start=Temporal.ZonedDateTime.from("2024-03-09T12:00[America/New_York]");
    const end=start.add({days:1});
    console.log(start.until(end).toString(),end.since(start,{largestUnit:"day"}).toString());
  `,["PT23H P1D"]);
});
test("zoned differences balance months and reject mismatched zones",()=>{
  check(`const a=Temporal.ZonedDateTime.from("2020-01-01T01:00[UTC]");
    const b=a.add({months:14,days:3,hours:6});
    console.log(a.until(b,{largestUnit:"year"}).toString(),a.since(b,{largestUnit:"month"}).toString());
    try{a.until(b.withTimeZone("+01:00"),{largestUnit:"days"})}catch(e){console.log(e.name)}`,["P1Y2M3DT6H -P14M3DT6H","RangeError"]);
});

test("duration totals and comparisons use the supplied calendar anchor",()=>{
  check(`const D=Temporal.Duration,relativeTo="2024-02-01";
    console.log(D.from("P1M").total({unit:"days",relativeTo}),D.from("P15D").total({unit:"month",relativeTo:"2024-04-01"}));
    console.log(D.compare("P1M","P29D",{relativeTo}),D.compare("P1M","P29D",{relativeTo:"2023-02-01"}));
    console.log(D.from("-P10DT12H").total({unit:"weeks",relativeTo}));
    try{new D().total({})}catch(e){console.log(e.name)}
  `,["29 0.5","0 -1","-1.5","RangeError"]);
});
test("relative duration totals measure a spring-forward day in elapsed hours",()=>{
  check(`const relativeTo="2024-03-09T12:00[America/New_York]";
    console.log(Temporal.Duration.from("P1D").total({unit:"hours",relativeTo}));
    console.log(Temporal.Duration.from("PT23H").total({unit:"day",relativeTo}));`,["23","1"]);
});
test("zoned differences preserve positive zero and reject mismatched offsets",()=>{
  check(`const a=Temporal.ZonedDateTime.from("2024-02-01T00:00[UTC]");
    console.log(Object.is(a.since(a).years,0));
    try{Temporal.Duration.from("P1D").total({unit:"hour",relativeTo:"2020-01-01T00:00-01:00[UTC]"})}catch(e){console.log(e.name)}`,["true","RangeError"]);
});
test("day rounding stays between adjacent midnights when a transition repeats the previous date",()=>{
  check(`const d=Temporal.ZonedDateTime.from("2010-03-04T23:10:00+08:00[Antarctica/Casey]");
    for(const roundingMode of ["floor","halfExpand","ceil"]){
      const r=d.round({smallestUnit:"day",roundingMode});console.log(r.day,r.hour,r.offset)
    }`,["4 0 +11:00","5 0 +11:00","5 0 +11:00"]);
});
