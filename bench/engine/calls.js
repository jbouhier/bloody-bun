// build/bin/bbun bench/engine/calls.js
// Eight dependent calls per while iteration amortize loop overhead.
// Results are ns/call including the caller's argument and result handling.
function unary(f, n) {
  let x = 0;
  while (n-- > 0) x = f(f(f(f(f(f(f(f(x))))))));
  return x;
}
function binary(f, n) {
  let x = 0, y = 1;
  while (n-- > 0) x = f(f(f(f(f(f(f(f(x,y),y),y),y),y),y),y),y);
  return x;
}
function identity(x) { return x; }
function plus(x) { return x + 1; }
function add(x, y) { return x + y; }
function makeAdder(bias) { return x => x + bias; }
function stateful() {
  let calls = 0;
  return x => { calls++; return x + (calls % 2); };
}
function measure(name, run, f, increment) {
  const n = 8192;
  if (run(f, 128) !== increment * 1024) throw Error(name);
  const start = Bun.nanoseconds();
  const result = run(f, n);
  const elapsed = Bun.nanoseconds() - start;
  if (result !== increment * n * 8) throw Error(name);
  console.log(name, elapsed / (n * 8));
}
measure("identity", unary, identity, 0);
measure("literal", unary, plus, 1);
measure("binary", binary, add, 1);
measure("closure", unary, makeAdder(2), 2);
measure("stateful", unary, stateful(), 0.5);
