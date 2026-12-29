const cases = [
  { name: "empty", values: [], expected: 0 },
  { name: "none positive", values: [-4, 0, -1], expected: 0 },
  { name: "all positive", values: [1, 2, 4], expected: 7 },
  { name: "alternating", values: [-3, 5, -2, 8], expected: 13 },
  { name: "repeated positives", values: [6, 0, 6, -1], expected: 12 },
  { name: "last positive", values: [-6, -3, -2, 1], expected: 1 },
];

function sumPositive(values) {
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > 0) {
      sum += values[i];
    }
  }
  return sum;
}

for (const example of cases) {
  const actual = sumPositive(example.values);
  if (actual !== example.expected) {
    throw new Error(example.name + ": expected " + example.expected + ", got " + actual);
  }
  console.log(example.name + ": " + actual);
}
