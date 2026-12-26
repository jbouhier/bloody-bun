import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("digital duration formatting carries a single sign and truncates fractions",()=>{
  check(`const df=new Intl.DurationFormat("en",{style:"digital",fractionalDigits:4});
    console.log(df.format({minutes:-2,seconds:-3,milliseconds:-4,microseconds:-567}));
    console.log(df.format("PT4H5M6.123456789S"));
    console.log(df.formatToParts({hours:2}).map(p=>p.unit||"_").join(","));
    console.log(new Intl.DurationFormat("en",{style:"long"}).format({hours:2,minutes:1}));`,
    ["-0:02:03.0045","4:05:06.1234","hour,_,minute,_,second,second,second","2 hours, 1 minute"]);
});
test("duration format rejects inconsistent units and mixed signs",()=>{
  check(`for(const run of [()=>new Intl.DurationFormat("en",{hours:"numeric",seconds:"short"}),
      ()=>new Intl.DurationFormat("en").format({hours:1,minutes:-1}),
      ()=>new Intl.DurationFormat("en").format({})]){try{run()}catch(e){console.log(e.name)}}`,
    ["RangeError","RangeError","TypeError"]);
});
test("Temporal.Duration formatting balances only through its largest unit",()=>{
  check(`const D=Temporal.Duration;
    const options={fractionalSecondDigits:0,roundingMode:"halfExpand"};
    console.log(D.from("PT59.9S").toString(options),D.from("PT1M59.9S").toString(options));
    console.log(D.from("-P1DT23H59M59.99S").toString(options));
    console.log(new D().toString({fractionalSecondDigits:4}),new D(0,0,0,0,1,120).toString({smallestUnit:"nanoseconds"}));
    try{new D().toString({smallestUnit:"minute"})}catch(e){console.log(e.name)}`,
    ["PT60S PT2M0S","-P2DT0S","PT0.0000S PT1H120M0.000000000S","RangeError"]);
});
