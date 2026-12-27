// Diagnostic only. The published script includes startup and exit.
const start = Bun.nanoseconds();
const values = Array.from({length:50000}, (_, i) => i * 7919 % 50000);
const ready = Bun.nanoseconds();
values.sort((a,b) => a - b);
const done = Bun.nanoseconds();
if (values.length !== 50000 || values[32123] !== 32123) throw Error("Incorrect sort");
console.log(JSON.stringify([ready - start, done - ready]));
