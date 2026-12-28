// Build disjoint batches before timing. Every suffix is five ASCII bytes.
const {chunk, repeats, escaped, iterations} = fixture;
const body = chunk.repeat(repeats);
const expected = escaped.repeat(repeats);
function inputs(start) {
  const strings = [];
  for (let i = 0; i < iterations; i++) strings.push(body + (start + i));
  return strings;
}
function verify(outputs, start) {
  if (outputs.length !== iterations) throw Error("output count");
  for (let i = 0; i < iterations; i++) {
    if (outputs[i] !== expected + (start + i)) throw Error("incorrect escape at " + i);
  }
}
function escapeOne(value) {
  return Bun.escapeHTML(value);
}
function escapeAll(strings) {
  const outputs = new Array(strings.length);
  for (let i = 0; i < strings.length; i++) {
    outputs[i] = escapeOne(strings[i]);
  }
  return outputs;
}
const warm = inputs(10000);
const fresh = inputs(20000);
verify(escapeAll(warm), 10000);
const start = Bun.nanoseconds();
const outputs = escapeAll(fresh);
const elapsed = Bun.nanoseconds() - start;
verify(outputs, 20000);
console.log(JSON.stringify([elapsed / iterations]));
