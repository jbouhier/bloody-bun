export const cases=[
  ["CommonJS","module.js","require(path)","m.answer"],
  ["JSON","data.json","require(path)","m.n"],
  ["TypeScript","typed.ts","require(path)","m.pick([{id:42}],42).id"],
  ["Dynamic import","math.mjs","await import(path)","m.add(40,2)"]
];
