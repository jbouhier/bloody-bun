const inputs = ["alpha beta", "<p>&", "東🙂", "it's"];
const expected = ["alpha beta", "&lt;p&gt;&amp;", "東🙂", "it&#x27;s"];
function batch(n) {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const s = Bun.escapeHTML(inputs[i % 4]);
    sum += s.length + s.charCodeAt(i % s.length);
  }
  return sum;
}
const n = 5000;
let want = 0;
for (let i = 0; i < n; i++) {
  const s = expected[i % 4];
  want += s.length + s.charCodeAt(i % s.length);
}
if (batch(n) !== want) throw Error("warmup");
const start = Bun.nanoseconds();
const result = batch(n);
const elapsed = Bun.nanoseconds() - start;
if (result !== want) throw Error("checksum");
console.log(JSON.stringify([elapsed / n]));
