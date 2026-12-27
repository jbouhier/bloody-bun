const rows=Array.from({length:25000},(_,id)=>({id,name:"blood"}));
const parsed=JSON.parse(JSON.stringify(rows));
let checksum=0;
for(let i=0;i<parsed.length;i++) checksum+=parsed[i].id+(parsed[i].name==="blood"?1:0);
if(checksum!==312512500) throw Error("Bad checksum");
console.log(checksum);
