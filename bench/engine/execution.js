// Run with build/bin/bbun bench/engine/execution.js. Times are ns/item.
const a = [], rows = [];
for (let i = 0; i < 4096; i++) {
  const x = (i % 128) - 64;
  a.push(x);
  rows.push({ x });
}

function sum(a) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i];
  return s;
}
function filtered(a) {
  let s = 0;
  for (let i = 0; i < a.length; i++) if (a[i] >= 0) s += a[i];
  return s;
}
function plus(x) { return x + 1; }
function makeAdder(bias) { return x => x + bias; }
function makeAffine(scale, bias) { return x => scale * x + bias; }
function calls(a, f) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += f(a[i]);
  return s;
}
function fields(a) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i].x;
  return s;
}
function measure(name, fn, input, arg, expected) {
  if (fn(input, arg) !== expected) throw Error(name);
  const start = Bun.nanoseconds();
  let total = 0;
  for (let j = 0; j < 32; j++) total += fn(input, arg);
  const elapsed = Bun.nanoseconds() - start;
  if (total !== expected * 32) throw Error(name);
  console.log(name, elapsed / (32 * input.length));
}
measure("sum", sum, a, null, -2048);
measure("filtered", filtered, a, null, 64512);
measure("call", calls, a, plus, 2048);
measure("closure", calls, a, makeAdder(1), 2048);
measure("affine", calls, a, makeAffine(3, 4), 10240);
measure("property", fields, rows, null, -2048);
