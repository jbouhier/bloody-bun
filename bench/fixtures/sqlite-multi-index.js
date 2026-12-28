// Run with build/bin/bbun bench/fixtures/sqlite-multi-index.js [--large].
import { Database } from "bun:sqlite";

const db = new Database();
const size = Bun.argv.includes("--large") ? 1050000 : 160000;
db.exec("CREATE TABLE t(id INTEGER PRIMARY KEY,a INTEGER,b INTEGER,n INTEGER)");
const seed = db.prepare("INSERT INTO t VALUES(?,?,?,0)");
db.transaction(() => {
  for (let i = 1; i <= size; i++) seed.run(i, size - i, i + 100);
})();
const a = db.prepare("UPDATE t SET n=n+1 WHERE a=?");
const b = db.prepare("UPDATE t SET n=n+1 WHERE b=?");
const del = db.prepare("DELETE FROM t WHERE b=?");
const ids = [];
db.onUpdate = db.onDelete = (conn, table, id) => ids.push(id);
const start = Bun.nanoseconds();
a.run(0);
b.run(101);
const warm = Bun.nanoseconds();
for (let i = 1; i <= 10; i++) {
  a.run(i);
  b.run(101 + i);
}
del.run(size + 100);
a.run(0);
const end = Bun.nanoseconds();
if (ids.length !== 23 || ids[22] !== size) throw Error("Wrong change count");
for (let i = 0; i <= 10; i++) {
  if (ids[i * 2] !== size - i || ids[i * 2 + 1] !== i + 1) throw Error("Wrong row ID");
}
if (db.query("SELECT sum(n) FROM t").values()[0][0] !== 21) throw Error("Wrong result");
console.log(size, "first-two-ms", (warm - start) / 1e6, "next-22-ms", (end - warm) / 1e6);
db.close();
