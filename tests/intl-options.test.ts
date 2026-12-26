import { test } from "bun:test";
import { check } from "./check-source";

test("plural operands accept ECMAScript whitespace and bigint ranges",()=>{
  check(`
    const pr=new Intl.PluralRules("en");
    console.log(pr.select("\\uFEFF1\\u00a0"),pr.selectRange(1n,2n))
  `,["one other"])
});

test("locale extensions fall back and supported collations override locale preferences",()=>{
  check(`
    const o=new Intl.Collator("de-u-co-phonebk",{collation:"eor"}).resolvedOptions();
    console.log(o.locale,o.collation,new Intl.Collator("ar",{collation:"compat"}).resolvedOptions().collation);
    console.log(new Intl.DateTimeFormat("zh-u-ca").resolvedOptions().calendar,Intl.supportedValuesOf("timeZone").includes("UTC"));
  `,["de eor compat","gregory true"])
});
