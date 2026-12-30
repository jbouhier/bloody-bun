const stable = require("fast-json-stable-stringify");
const cache = new Map();
for (const query of [{ a: 1, b: 2 }, { b: 2, a: 1 }, { a: 2 }]) {
  const key = stable(query);
  if (!cache.has(key)) cache.set(key, cache.size + 1);
  console.log(key, cache.get(key));
}
