// Include every parsed field and checksum verification in the elapsed time.
const start = Bun.nanoseconds();
const rows = Array.from({length:25000}, (_,i) => ({id:(i*7919+1237)%25000,name:"user-"+i}));
const created = Bun.nanoseconds();
const json = JSON.stringify(rows);
const written = Bun.nanoseconds();
const parsed = JSON.parse(json);
const decoded = Bun.nanoseconds();
let checksum = 0;
for (let i = 0; i < parsed.length; i++) {
  checksum += parsed[i].id * (i+1) + (parsed[i].name === "user-"+i ? 1 : 0);
}
if (checksum !== 3906204637500) throw Error("Bad checksum");
const read = Bun.nanoseconds();
if (json.length !== 802781 || parsed.length !== rows.length ||
    parsed[0].id !== 1237 || parsed[12500].id !== 13737 ||
    parsed.at(-1).id !== 18318 || parsed[1].name !== "user-1" ||
    parsed[1] === rows[1] || parsed[1] !== parsed[1]) {
  throw Error("Unexpected JSON result");
}
console.log(JSON.stringify([created-start,written-created,decoded-written,read-decoded,read-start,checksum]));
