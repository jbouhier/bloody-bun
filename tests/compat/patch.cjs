const pointer = require("jsonpointer");
const state = { users: [{ name: "Alice" }, { name: "Ben" }] };
for (const [path, value] of [["/users/1/name", "Benji"], ["/users/0/active", true]]) {
  console.log(path, pointer.get(state, path), value);
  pointer.set(state, path, value);
}
console.log(JSON.stringify(state));
