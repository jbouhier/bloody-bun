const path="./bench/fixtures/FILE";
const first=LOAD;
const m=first;
if(READ!==42)throw Error("incorrect exports");
let same=0;
const start=Bun.nanoseconds();
for(let i=0;i<128;i++){
  const current=LOAD;
  same+=current===first;
}
const elapsed=Bun.nanoseconds()-start;
if(same!==128)throw Error("module identity");
console.log(JSON.stringify([elapsed/128]));
