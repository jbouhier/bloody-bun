import { test } from "bun:test";
import { check } from "./check-source";

test("regular expressions backtrack backwards inside lookbehind with exact capture spans",()=>{
  check(String.raw`
    const m=/(?<=([ab]+)([bc]+))$/d.exec("abc");
    console.log(m[1],m[2],m.indices[1].join(),m.indices[2].join());
    console.log(/(?<=([a-z])+)\d/.exec("abcd3")[1],/(?<!a+)b/.test("ab"));
    console.log(/(?<=\1([a-z]+))!/.test("xyxy!"),/(?<=\1([a-z]+))!/.test("xyz!"))
  `,["a bc 0,1 1,3","a false","true false"])
});

test("repetition resets disjoint captures, skips empty iterations and matches unbound references",()=>{
  check(String.raw`
    const m=/(?:(a)|(b))+/.exec("aab");
    console.log(m[1],m[2],/^(a)?b\1$/.test("b"),/abc()?/.exec("abc")[1]);
    console.log(/^(?:(?<x>a)|(?<x>b))+\k<x>$/.test("aba"),/^(?:(?<x>a)|(?<x>b))+\k<x>$/.test("abb"));
    console.log(/(?:a?|b)*/.exec("ab")[0])
  `,["undefined b true undefined","false true","ab"])
});

test("regexp grammar distinguishes class escapes, out-of-bounds references and huge quantifiers",()=>{
  check(String.raw`
    console.log(/\</.test("<"),/[\d-a]+/.exec("1-a")[0],new RegExp("b{9007199254740991}","u").test("b"));
    for(const pattern of ["/[a--z]/","/\\1/u","/\\8/u"]){
      try{eval(pattern)}catch(e){console.log(e.name)}
    }
    try{new /a/()}catch(e){console.log(e.name)}
  `,["true 1-a false",...Array(3).fill("SyntaxError"),"TypeError"])
});
