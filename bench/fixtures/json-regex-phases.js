// Phase timings exclude startup and teardown. Validate outside the timers.
const start = Bun.nanoseconds();
const rows = Array.from({length:25000}, (_,id) => ({id,name:"blood"}));
const created = Bun.nanoseconds();
const json = JSON.stringify(rows);
const written = Bun.nanoseconds();
const parsed = JSON.parse(json);
const read = Bun.nanoseconds();
const text = "bun-42 blood-13 ".repeat(50000);
const ready = Bun.nanoseconds();
const matches = text.match(/[a-z]+-[0-9]+/g);
const done = Bun.nanoseconds();
if (json.length !== 688891 || parsed.length !== rows.length || parsed.at(-1).id !== 24999 ||
    matches.length !== 100000 || matches[0] !== "bun-42" || matches.at(-1) !== "blood-13") {
  throw Error("Unexpected output");
}
console.log(JSON.stringify([created-start,written-created,read-written,ready-read,done-ready]));
