import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("ListFormat renders iterable strings, locale separators and structured parts",()=>{
  check(`const f=new Intl.ListFormat("en-US");
    console.log(f.format(new Set(["apples","pears","limes"])));
    console.log(f.formatToParts("ab").map(x=>x.type+":"+x.value).join("|"));
    console.log(new Intl.ListFormat("es-ES").format(["a","b","c"]));
    console.log(new Intl.ListFormat("fr",{type:"disjunction"}).format(["a","b"]))`,
    ["apples, pears, and limes","element:a|literal: and |element:b","a, b y c","a ou b"]);
});
test("ListFormat closes iterators on non-strings and validates options",()=>{
  check(`const it={ [Symbol.iterator](){return this},next(){return {value:1}},return(){console.log("closed");return {}}};
    try{new Intl.ListFormat().format(it)}catch(e){console.log(e.name)}
    try{new Intl.ListFormat("en",{type:"bad"})}catch(e){console.log(e.name)}`,["closed","TypeError","RangeError"]);
});
test("supportedLocalesOf boxes options while ListFormat requires an object",()=>{
  check(`Object.defineProperty(Number.prototype,"localeMatcher",{get(){console.log("option");return "lookup"}});
    console.log(Intl.ListFormat.supportedLocalesOf("en",1).join());
    try{new Intl.ListFormat("en",1)}catch(e){console.log(e.name)}`,["option","en","TypeError"]);
});
test("NumberFormat rounds at decimal boundaries without losing BigInt or string precision",()=>{
  check(`const f=new Intl.NumberFormat("en-US",{minimumFractionDigits:2,maximumFractionDigits:2,roundingIncrement:5});
    console.log(f.format(1.025),f.format(-1.025),f.format(1.024));
    console.log(f.format(9007199254740993n),f.format("9007199254740993.125"));
    console.log(f.format===f.format,f.format.name==="",f.format.length);
    console.log(new Intl.NumberFormat("de-DE").format(12345.6))`,
    ["1.05 -1.05 1.00","9,007,199,254,740,993.00 9,007,199,254,740,993.15","true true 1","12.345,6"]);
});
test("NumberFormat reports options and labeled parts, rejects invalid combinations",()=>{
  check(`const F=Intl.NumberFormat;
    const f=F("en",{style:"currency",currency:"usd"});
    console.log(f.formatToParts(-12).map(x=>x.type+"="+x.value).join("|"));
    console.log(f.resolvedOptions().currency,f.resolvedOptions().minimumFractionDigits);
    for(const options of [{style:"currency"},{currency:"12A"},{minimumFractionDigits:4,maximumFractionDigits:1},{roundingIncrement:3}]){
      try{new F("en",options)}catch(e){console.log(e.name)}
    }`,["minusSign=-|currency=$|integer=12|decimal=.|fraction=00","USD 2","TypeError","RangeError","RangeError","RangeError"]);
});
test("Number, BigInt and NumberFormat share grouping, digit substitution and sign rules",()=>{
  check(`console.log((1234.568).toLocaleString("de",{maximumFractionDigits:2}));
    console.log((12345678901234567890n).toLocaleString("en-IN"));
    const nf=new Intl.NumberFormat("en-u-nu-thai");
    console.log(nf.resolvedOptions().numberingSystem,nf.format(1234));
    console.log(new Intl.NumberFormat("en",{numberingSystem:"arab"}).format(1234.56));
    console.log(new Intl.NumberFormat("en",{notation:"scientific"}).format(0.000345))`,
    ["1.234,57","1,23,45,67,89,01,23,45,67,890","thai ๑,๒๓๔","١٬٢٣٤٫٥٦","3.45E-4"]);
});
test("plural categories reflect rounding, visible zeros, ordinals and Polish endings",()=>{
  check(`const P=Intl.PluralRules;
    console.log(new P("en").select(1.0001),new P("en",{minimumFractionDigits:1}).select(1));
    const o=new P("en",{type:"ordinal"});
    console.log([1,2,3,4,11,21].map(n=>o.select(n)).join());
    const p=new P("pl");
    console.log([1,2,5,12,22,1.1].map(n=>p.select(n)).join());
    console.log(new P("en").selectRange(2,1),p.resolvedOptions().pluralCategories.join())`,
    ["one other","one,two,few,other,other,one","one,few,many,many,few,other","other one,few,many,other"]);
});
test("relative time uses locale grammar and labels numeric parts",()=>{
  check(`const f=new Intl.RelativeTimeFormat("en",{numeric:"auto"});
    console.log(f.format(-1,"days"),f.format(0,"day"),f.format(1,"day"));
    console.log(f.formatToParts(-2,"weeks").map(p=>[p.type,p.value,p.unit].join(":")).join("|"));
    console.log(new Intl.RelativeTimeFormat("pl").format(3,"month"))`,
    ["yesterday today tomorrow","integer:2:week|literal: weeks ago:","za 3 miesiące"]);
});
test("DateTimeFormat honors offset zones and hour cycles across midnight",()=>{
  check(`const f=Intl.DateTimeFormat("en-US",{timeZone:"-03:30",hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
    console.log(f.format(0),f.format===f.format);
    console.log(f.formatToParts(0).filter(x=>x.type!=="literal").map(x=>x.value).join());
    console.log(f.resolvedOptions().timeZone);
    for(const options of [{dateStyle:"short",year:"numeric"},{timeZone:"+24"},{fractionalSecondDigits:4}]){
      try{new Intl.DateTimeFormat("en",options)}catch(e){console.log(e.name)}
    }`,["12/31/1969, 20:30 true","12,31,1969,20,30","-03:30","TypeError","RangeError","RangeError"]);
});

test("compact notation selects locale-specific powers, spacing and plural labels",()=>{
  check(`for(const locale of ["de-DE","en-IN","ja-JP","ko-KR","zh-TW"]){
    const f=new Intl.NumberFormat(locale,{notation:"compact"});
    console.log(f.format(1000),f.format(100000),f.format(987654321));
  }
  const f=new Intl.NumberFormat("de",{notation:"compact",compactDisplay:"long"});
  console.log(f.format(1000000),f.format(2000000))`,
  ["1000 100.000 988 Mio.","1K 1L 99Cr","1000 10万 9.9億","1천 10만 9.9억","1000 10萬 9.9億","1 Million 2 Millionen"]);
});
test("currency, units and non-numeric parts follow the resolved locale",()=>{
  check(`for(const locale of ["de-DE","en-US","ko-KR","zh-TW"]){
    console.log(new Intl.NumberFormat(locale,{style:"currency",currency:"USD",currencySign:"accounting"}).format(-1),
      new Intl.NumberFormat(locale,{style:"unit",unit:"kilometer-per-hour"}).format(5),
      new Intl.NumberFormat(locale).format(NaN));
  }`,["-1,00 $ 5 km/h NaN","($1.00) 5 km/h NaN","(US$1.00) 5km/h NaN","(US$1.00) 5 公里/小時 非數值"]);
});

test("chained Intl formatters expose a shared immutable symbol and only unwrap legacy methods",()=>{
  check(`let previous;
    for(const C of [Intl.NumberFormat,Intl.DateTimeFormat]){
      const o=Object.create(C.prototype);console.log(C.call(o,"en")===o);
      const s=Object.getOwnPropertySymbols(o)[0],d=Object.getOwnPropertyDescriptor(o,s);
      console.log(s.description,d.writable,d.enumerable,d.configurable,d.value instanceof C);
      if(previous)console.log(previous===s);previous=s;
      console.log(typeof o.format,o.resolvedOptions().locale);
      try{o.formatToParts(0)}catch(e){console.log(e.name)}
      try{C.call(o)}catch(e){console.log(e.name)}
    }`,["true","IntlLegacyConstructedSymbol false false false true","function en","TypeError","TypeError",
    "true","IntlLegacyConstructedSymbol false false false true","true","function en","TypeError","TypeError"]);
});
test("unsupported numbering system options preserve the supported locale extension",()=>{
  check(`const nf=new Intl.NumberFormat("en-u-nu-arab",{numberingSystem:"invalid"});
    console.log(nf.resolvedOptions().locale,nf.resolvedOptions().numberingSystem)`,["en-u-nu-arab arab"]);
});

test("Intl DateTimeFormat preserves supported locale extensions and formats fractional seconds",()=>{
  check(`const opts={minute:"numeric",second:"numeric",fractionalSecondDigits:3,timeZone:"UTC"};
    for(const locale of ["en","en-u-nu-arab","en-u-nu-deva"]){
      const f=new Intl.DateTimeFormat(locale,opts);console.log(f.resolvedOptions().locale,f.format(123456));
    }
    const f=new Intl.DateTimeFormat("en-u-ca-iso8601-hc-h23-nu-arab",{calendar:"invalid",numberingSystem:"invalid",hour:"numeric"});
    console.log(f.resolvedOptions().locale,f.resolvedOptions().hourCycle);
    console.log(new Intl.DateTimeFormat("ja",{hour:"numeric",hour12:true}).resolvedOptions().hourCycle)`,
    ["en 02:03.456","en-u-nu-arab ٠٢:٠٣٫٤٥٦","en-u-nu-deva ०२:०३.४५६","en-u-ca-iso8601-hc-h23-nu-arab h23","h11"]);
});

test("compound unit affixes wrap the signed number with locale-specific spacing",()=>{
  check(`for(const locale of ["ja","zh-TW","ko"]){
    const n=new Intl.NumberFormat(locale,{style:"unit",unit:"kilometer-per-hour",unitDisplay:"long"});
    console.log(n.format(-987),n.formatToParts(-987).filter(p=>p.type==="unit").length)
  }`,["時速 -987 キロメートル 2","每小時 -987 公里 2","시속 -987킬로미터 2"])
});

test("currency ranges share signs and suffixes and preserve range sources",()=>{
  check(`
    const en=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
    console.log(en.formatRange(3,5),en.formatRangeToParts(3,5)[2].source);
    for(const tag of ["en-US","pt-PT"]){
      const n=new Intl.NumberFormat(tag,{style:"currency",currency:tag==="pt-PT"?"EUR":"USD",signDisplay:"always"});
      console.log(n.formatRange(2.9,3.1))
    }
  `,["$3 – $5 shared","+$2.90–3.10","+2,90 - 3,10 €"])
});

test("plural selection uses mathematical strings and BigInts without binary64 rounding",()=>{
  check(`
    const p=new Intl.PluralRules("en",{maximumFractionDigits:0,roundingMode:"ceil"});
    console.log(p.select("1.0000000000000001"),p.select(1n));
    console.log(new Intl.PluralRules("sl").select(102n),new Intl.PluralRules("gv").select(20));
  `,["other one","two few"])
});

test("resolved options create own data properties even over inherited accessors",()=>{
  check(`
    const r=new Intl.RelativeTimeFormat("pl",true);
    console.log(r.format(1000,"second"),r.format(10000,"second"));
    Object.defineProperty(Object.prototype,"style",{get(){throw 1}});
    console.log(new Intl.RelativeTimeFormat().resolvedOptions().style)
  `,["za 1000 sekund za 10 000 sekund","long"])
});

test("date range parts share month and year or the common date before a time range",()=>{
  check(`
    const f=new Intl.DateTimeFormat("en-US",{timeZone:"UTC",month:"short",day:"numeric",year:"numeric"});
    const a=Date.UTC(2020,0,2),b=Date.UTC(2020,0,4);
    console.log(f.formatRange(a,b),f.formatRange(a,Date.UTC(2020,1,7)));
    console.log(f.formatRangeToParts(a,b).map(p=>p.source).join());
    const dt=new Intl.DateTimeFormat("en-US");
    console.log(dt.formatRange(new Temporal.PlainDateTime(2021,8,4,0,30,45),new Temporal.PlainDateTime(2021,8,4,23,30,45)));
    let n=0;try{dt.formatRange({valueOf(){n++;return NaN}},new Temporal.PlainTime())}catch(e){console.log(e.name,n)}
  `,["Jan 2 – 4, 2020 Jan 2 – Feb 7, 2020","shared,shared,startRange,shared,endRange,shared,shared","8/4/2021, 12:30:45 AM – 11:30:45 PM","TypeError 1"])
});

test("lunisolar date parts report related years, cyclic names and leap month identities",()=>{
  check(`
    const zh=new Intl.DateTimeFormat("zh-u-ca-chinese",{year:"numeric",timeZone:"UTC"});
    console.log(zh.format(Date.UTC(2019,5,1)));
    for(const calendar of ["chinese","dangi","hebrew"]){
      const f=new Intl.DateTimeFormat("en",{calendar,year:"numeric",month:"numeric",day:"numeric",timeZone:"UTC"});
      const parts=f.formatToParts(Date.UTC(2023,2,25));
      console.log(parts.filter(p=>p.type==="month"||p.type==="relatedYear").map(p=>p.value).join())
    }
  `,["2019己亥年","2bis,2023","2bis,2023","Nisan"])
});

test("eras and year numbers reflect the selected calendar",()=>{
  check(`
    const f=new Intl.DateTimeFormat("en",{calendar:"japanese",era:"long",year:"numeric",timeZone:"UTC"});
    console.log(f.format(Date.UTC(2019,3,30)),f.format(Date.UTC(2019,4,1)));
  `,["31 Heisei 1 Reiwa"])
});
test("zone aliases share display names and preserve identifiers",()=>{
  check(`for(const timeZone of ["Asia/Calcutta","Asia/Kolkata"]){
    const f=new Intl.DateTimeFormat("en",{timeZone,timeZoneName:"long"});
    console.log(f.resolvedOptions().timeZone,f.formatToParts(0).find(p=>p.type==="timeZoneName").value);
  }`,["Asia/Calcutta India Standard Time","Asia/Kolkata India Standard Time"]);
});
test("Lingala accepts phonetic collation",()=>{
  check('console.log(new Intl.Collator("ln",{collation:"phonetic"}).resolvedOptions().collation)',["phonetic"]);
});
