import { Database } from "bun:sqlite";
const db = new Database(":memory:");
db.run("CREATE TABLE orders(id INTEGER PRIMARY KEY, cents INTEGER)");
const add = db.prepare("INSERT INTO orders(cents) VALUES (?)");
db.transaction(() => {
  add.run(250);
  add.run(150);
})();
const read = db.query("SELECT SUM(cents) AS total FROM orders");
console.log(Response.json(read.get()).status, read.get().total);
db.close();
