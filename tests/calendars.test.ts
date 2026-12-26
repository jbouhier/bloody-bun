import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("Gregorian aliases, Japanese transitions and year offsets preserve the ISO day",()=>{
  check(`const D=Temporal.PlainDate;
    const d=D.from({calendar:"gregory",era:"bc",eraYear:2,month:1,day:1});
    console.log(d.year,d.era,d.eraYear,d.toString());
    const a=D.from("2019-04-30[u-ca=japanese]"), b=a.add({days:1});
    console.log(a.era,a.eraYear,b.era,b.eraYear,b.withCalendar("roc").year,b.withCalendar("buddhist").year);
    console.log(b.equals(b.withCalendar("iso8601")),b.toString({calendarName:"never"}))`,
    ["-1 bce 2 -000001-01-01[u-ca=gregory]","heisei 31 reiwa 1 108 2562","false 2019-05-01"]);
});
test("Hebrew leap months, Coptic intercalary days and tabular Islamic dates round trip",()=>{
  check(`const D=Temporal.PlainDate;
    for(const fields of [
      {calendar:"hebrew",year:5784,monthCode:"M05L",day:1},
      {calendar:"coptic",year:1739,month:13,day:6},
      {calendar:"islamic-civil",year:1445,month:1,day:1},
      {calendar:"indian",year:1946,month:1,day:1}
    ]){
      const d=D.from(fields);
      console.log(d.toString(),d.year,d.monthCode,d.day,d.era);
    }`,["2024-02-10[u-ca=hebrew] 5784 M05L 1 am","2023-09-11[u-ca=coptic] 1739 M13 6 am","2023-07-19[u-ca=islamic-civil] 1445 M01 1 ah","2024-03-21[u-ca=indian] 1946 M01 1 shaka"]);
});
test("date-time conversions retain the calendar and local date",()=>{
  check(`const a=Temporal.PlainDateTime.from({year:5784,monthCode:"M05L",day:1,calendar:"hebrew",hour:9});
    const z=a.toZonedDateTime("UTC");
    console.log(a.year,a.monthCode,z.calendarId,z.hour,z.toPlainDate().toString());
    console.log(z.withCalendar("buddhist").year,a.toString({calendarName:"never"}));
    console.log(Temporal.ZonedDateTime.from(z.toString()).equals(z))`,
    ["5784 M05L hebrew 9 2024-02-10[u-ca=hebrew]","2567 2024-02-10T09:00:00","true"]);
});
test("partial dates keep a calendar-specific reference day and accept ISO zone annotations",()=>{
  check(`const d=Temporal.PlainDate.from("2024-02-14[u-ca=hebrew]");
    const ym=d.toPlainYearMonth(),md=d.toPlainMonthDay();
    console.log(ym.calendarId,ym.year,ym.monthCode,ym.daysInMonth,ym.toPlainDate({day:5}).equals(d));
    console.log(md.calendarId,md.monthCode,md.day,md.toPlainDate({year:5784}).equals(d));
    console.log(Temporal.PlainYearMonth.from({calendar:"roc",year:113,month:2}).toString());
    console.log(Temporal.PlainMonthDay.from("11-18[+01:00][u-ca=ISO8601]").toString())`,
    ["hebrew 5784 M05L 30 true","hebrew M05L 5 true","2024-02-01[u-ca=roc]","11-18"]);
});
test("calendar arithmetic counts actual months and compares unadjusted dates at month ends",()=>{
  check(`const D=Temporal.PlainDate;
    const a=D.from({calendar:"hebrew",year:5784,month:6,day:30});
    console.log(a.add({years:1}).monthCode,a.add({years:1}).day,a.subtract({months:1}).monthCode);
    const b=D.from({calendar:"coptic",year:1739,month:12,day:1}),c=b.add({months:2});
    console.log(c.year,c.month,c.day,b.until(c,{largestUnit:"months"}).months);
    console.log(D.from("2023-01-29[u-ca=gregory]").until("2023-02-28[u-ca=gregory]",{largestUnit:"months"}).toString())`,
    ["M06 29 M05","1740 1 1 2","P30D"]);
});
test("large calendar shifts validate the final day of the month",()=>{
  check(`const d=new Temporal.PlainDate(-271821,4,19);
    console.log(d.add({months:6570976,days:25}).toString())`,["+275760-09-13"]);
});
test("lunar and Persian New Year dates convert both ways",()=>{
  check(`for(const [calendar,year] of [["chinese",2024],["dangi",2024],["persian",1403],["islamic-umalqura",1445]]){
      const d=Temporal.PlainDate.from({calendar,year,month:1,day:1});
      console.log(d.withCalendar("iso8601").toString(),d.year,d.monthCode,d.day)
    }
    const z=Temporal.PlainDate.from("2023-03-22[u-ca=chinese]");
    console.log(z.monthCode,z.month,z.add({months:1}).monthCode)`,
    ["2024-02-10 2024 M01 1","2024-02-10 2024 M01 1","2024-03-20 1403 M01 1","2023-07-19 1445 M01 1","M02L 3 M03"]);
});
