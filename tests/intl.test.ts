import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("canonical locales apply language and region aliases, sort extensions and deduplicate",()=>{
  check(`console.log(Intl.getCanonicalLocales(["IW-il","he-IL","EN-us-u-nu-latn-ca-gregory","sh-RS","de-DD"]).join());
    console.log(Intl.getCanonicalLocales({1:"ZH-hant-tw",length:2}).join(),Object.prototype.toString.call(Intl))`,["he-IL,en-US-u-ca-gregory-nu-latn,sr-Latn-RS,de-DE","zh-Hant-TW [object Intl]"]);
});
test("canonical locales reject invalid grammar and non-string array elements",()=>{
  check(`for(const v of ["en_US","a","de-u","x-private","de-1901-1901","en-a-bb-a-cc",[false],null]){
      try{Intl.getCanonicalLocales(v)}catch(e){console.log(e.name)}
    }`,[...Array(6).fill("RangeError"),"TypeError","TypeError"]);
});
test("supported values return fresh sorted arrays",()=>{
  check(`const a=Intl.supportedValuesOf("currency");a.length=0;
    console.log(Intl.supportedValuesOf("currency").includes("EUR"),Intl.supportedValuesOf("calendar").includes("iso8601"));
    try{Intl.supportedValuesOf("hello")}catch(e){console.log(e.name)}`,["true true","RangeError"]);
});

test("Locale merges options with the canonical base and Unicode extension",()=>{
  check(`const l=new Intl.Locale("iw-IL-u-ca-gregory-nu-latn-x-test",{region:"us",calendar:"hebrew",numeric:true});
    console.log(l.toString(),l.language,l.region,l.script,l.baseName,l.calendar,l.numeric,l.numberingSystem);
    l.toString=()=>{throw 1};
    console.log(Intl.getCanonicalLocales(l)[0],Object.prototype.toString.call(l),l instanceof Intl.Locale);`,["he-US-u-ca-hebrew-kn-nu-latn-x-test he US undefined he-US hebrew true latn","he-US-u-ca-hebrew-kn-nu-latn-x-test [object Intl.Locale] true"]);
});
test("Locale options are read in order and reject invalid values",()=>{
  check(`const o={get language(){console.log("language");return "FR"},get variants(){console.log("variants");return "fonipa-1996"}};
    console.log(String(new Intl.Locale("en",o)));
    for(const f of [()=>Intl.Locale("de"),()=>new Intl.Locale(false),()=>new Intl.Locale("en",{caseFirst:"bad"}),()=>new Intl.Locale("en",{language:"en-US"})]){
      try{f()}catch(e){console.log(e.name)}
    }`,["language","variants","fr-1996-fonipa","TypeError","TypeError","RangeError","RangeError"]);
});
test("likely subtags keep explicit fields and Unicode extensions",()=>{
  check(`const a=new Intl.Locale("zh-TW-u-nu-latn");
    console.log(a.maximize().toString(),a.maximize().minimize().toString(),new Intl.Locale("und").maximize().baseName);
    console.log(new Intl.Locale("ar").getTextInfo().direction,new Intl.Locale("ja-JP").getTimeZones().join())`,["zh-Hant-TW-u-nu-latn zh-TW-u-nu-latn en-Latn-US","rtl Asia/Tokyo"]);
});
test("Locale information uses territory defaults, overrides and fresh results",()=>{
  check(`const de=new Intl.Locale("de-DE-u-fw-fri-hc-h12");
    console.log(de.getWeekInfo().firstDay,de.getWeekInfo().weekend.join(),de.getHourCycles().join());
    console.log(de.getCalendars()[0],de.getNumberingSystems()[0],de.getTimeZones()!==de.getTimeZones(),new Intl.Locale("de").getTimeZones());`,["5 6,7 h12","gregory latn true undefined"]);
});
test("Locale canonicalizes legacy tags before applying options and preserves explicit script choices",()=>{
  check(`console.log(new Intl.Locale("und-Armn-SU",{language:"ru"}).toString(),new Intl.Locale("en-Shaw").maximize().toString());
    console.log(Intl.getCanonicalLocales(["zh-hakka","cel-gaulish","art-lojban","hy-arevela"]).join());
    console.log(new Intl.Locale("en-Zxxx").getTextInfo().direction)`,["ru-Armn-AM en-Shaw-GB","hak,xtg,jbo,hy","undefined"]);
});

test("locale aliases resolve by language, region and extension key",()=>{
  check(`
    console.log(Intl.getCanonicalLocales(["sgn-GR","hy-810","und-u-rg-no23","und-t-m0-names","und-u-tz-cnckg"]).join());
    console.log(Intl.supportedValuesOf("timeZone").includes("Etc/GMT+1"),Intl.supportedValuesOf("currency").includes("XXX"));
    console.log(new Intl.Locale("und-Zzzz").getTextInfo().direction,new Intl.Locale("ur-Aran").getTextInfo().direction)
  `,["gss,hy-AM,und-u-rg-no50,und-t-m0-prprname,und-u-tz-cnsha","true true","undefined rtl"])
});

test("locale information honors language before regional defaults",()=>{
  check(`for(const tag of ["en-CA","fr-CA"])console.log(new Intl.Locale(tag).getHourCycles().join());
    for(const tag of ["ar","ar-SA","hi","und-BD"])console.log(new Intl.Locale(tag).getNumberingSystems().join());
    console.log(new Intl.Locale("und-Brai").getTextInfo().direction)
  `,["h12","h23","latn,arab","arab","latn,deva","latn","undefined"])
});
