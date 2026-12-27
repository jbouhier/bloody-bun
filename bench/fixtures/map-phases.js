// Diagnostic only. The published comparison times the entire CLI process.
const m = new Map();
let sum = 0;
const start = Bun.nanoseconds();
for (let i = 0; i < 100000; i++) sum += i * i;
const arithmetic = Bun.nanoseconds();
for (let i = 0; i < 100000; i++) m.set(i, i * i);
const inserted = Bun.nanoseconds();
for (let i = 0; i < 100000; i++) sum += m.get(i);
const fixed = Bun.nanoseconds();
for (let i = 0; i < m.size; i++) sum += m.get(i);
const end = Bun.nanoseconds();
if (sum !== 999985000050000 || m.size !== 100000) throw Error("Invalid Map results");
console.log(JSON.stringify([arithmetic - start, inserted - arithmetic, fixed - inserted, end - fixed]));
