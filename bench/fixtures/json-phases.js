// Include every parsed field and checksum verification in the elapsed time.
const start = Bun.nanoseconds();
const rows = Array.from({length:25000}, (_,id) => ({id,name:"blood"}));
const created = Bun.nanoseconds();
const json = JSON.stringify(rows);
const written = Bun.nanoseconds();
const parsed = JSON.parse(json);
const decoded = Bun.nanoseconds();
let checksum = 0;
for (let i = 0; i < parsed.length; i++) {
  checksum += parsed[i].id + (parsed[i].name === "blood" ? 1 : 0);
}
if (checksum !== 312512500) throw Error("Bad checksum");
const read = Bun.nanoseconds();
if (json.length !== 688891 || parsed.length !== rows.length ||
    parsed[0].id !== 0 || parsed[12500].id !== 12500 ||
    parsed.at(-1).id !== 24999 || parsed[1].name !== "blood" ||
    parsed[1] === rows[1] || parsed[1] !== parsed[1]) {
  throw Error("Unexpected JSON result");
}
console.log(JSON.stringify([created-start,written-created,decoded-written,read-decoded,read-start,checksum]));
