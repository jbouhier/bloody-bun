// Input columns are shared. Create and verify every object inside the timer.
const {ids,names,scores} = require("./nested-input.json");
const start = Bun.nanoseconds();
const rows = Array.from({length:25000}, (_,i) => ({
  id:ids[i], profile:{name:names[i],score:scores[i]}
}));
const created = Bun.nanoseconds();
const json = JSON.stringify(rows);
const written = Bun.nanoseconds();
const parsed = JSON.parse(json);
const decoded = Bun.nanoseconds();
let checksum = 0;
for (let i = 0; i < parsed.length; i++) {
  checksum += parsed[i].id * (i+1) + parsed[i].profile.score + (parsed[i].profile.name === names[i] ? 1 : 0);
}
if (checksum !== 3898291333121) throw Error("Bad checksum");
const read = Bun.nanoseconds();
if (json.length !== 1485474 || parsed.length !== 25000 ||
    parsed[0].id !== ids[0] || parsed[12500].profile.score !== scores[12500] ||
    parsed.at(-1).profile.name !== names[24999] || parsed[1] === rows[1] ||
    parsed[1].profile === rows[1].profile || parsed[1].profile !== parsed[1].profile) {
  throw Error("Unexpected JSON result");
}
console.log(JSON.stringify([created-start,written-created,decoded-written,read-decoded,read-start,checksum]));
