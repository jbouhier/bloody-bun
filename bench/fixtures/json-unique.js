const rows = Array.from({length:25000}, (_,i) => ({id:(i*7919+1237)%25000,name:"user-"+i}));
const json = JSON.stringify(rows);
const parsed = JSON.parse(json);
let checksum = 0;
for (let i = 0; i < parsed.length; i++) {
  checksum += parsed[i].id * (i+1) + (parsed[i].name === "user-"+i ? 1 : 0);
}
if (checksum !== 3906204637500) throw Error("Bad checksum");
console.log(checksum);
