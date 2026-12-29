const LRU = require("quick-lru");
const seen = new LRU({maxSize: 100});
const events = [];
for (const [id, value] of [["a", 10], ["b", 5], ["a", 10], ["c", 2]]) {
  if (seen.has(id)) continue;
  seen.set(id, true);
  events.push(value);
}
console.log(events.length, events.reduce((a,b) => a + b, 0));
