import { expect, test } from "bun:test";

function check(source:string, expected:string[]) {
  const bin=process.env.BBUN ?? (process.platform==="win32"?"./bbun.exe":"./bbun");
  const p=Bun.spawnSync([bin,"-e",source],{timeout:5000});
  expect(p.stderr.toString()).toBe("");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString().trim().split(/\r?\n/)).toEqual(expected);
}

test("base64 and hex round trip arbitrary bytes and subarrays",()=>{
  check(`const a=Uint8Array.fromHex("01fBff12");
    console.log(a.toHex(),a.subarray(1,3).toBase64(),a.subarray(1,3).toBase64({alphabet:"base64url",omitPadding:true}));
    console.log(Uint8Array.fromBase64(" -_8 ",{alphabet:"base64url"}).toHex());`,["01fbff12 +/8= -_8","fbff"]);
});
test("in-place decoding commits complete chunks, preserves boundaries and reports consumption",()=>{
  check(`const a=new Uint8Array(5), b=a.subarray(1,4);
    const r=b.setFromBase64(" YWJj !");console.log(r.read,r.written,a.toHex());
    const s=a.setFromBase64("YWJjZA",{lastChunkHandling:"stop-before-partial"});
    console.log(s.read,s.written);
    try{b.setFromHex("aabbzz")}catch(e){console.log(e.name,b.toHex())}
    try{a.setFromBase64("Zm9vZh==",{lastChunkHandling:"strict"})}catch(e){console.log(e.name,b.toHex())}`,["5 3 0061626300","4 3","SyntaxError aabb63","SyntaxError 6f6f63"]);
});
test("codec methods require a Uint8Array and string arguments",()=>{
  check(`for(const f of [()=>Uint8Array.fromBase64(1),()=>Uint8Array.fromHex("a"),()=>Uint8Array.prototype.toBase64.call(new Int8Array(2)),()=>Uint8Array.fromBase64("",{alphabet:"url"})]){
      try{f()}catch(e){console.log(e.name)}
    }`,["TypeError","SyntaxError","TypeError","TypeError"]);
});
test("immutable targets reject writes before option access",()=>{
  check(`const a=new Uint8Array(new ArrayBuffer(2).transferToImmutable());
    try{a.setFromBase64("AA==",{get alphabet(){console.log("read")}})}catch(e){console.log(e.name)}`,["TypeError"]);
});
