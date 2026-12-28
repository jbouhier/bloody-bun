// Run with build/bin/bbun bench/fixtures/sqlite-hook-predicates.js.
// Seed outside the timed batch. Check every affected row ID.
import { Database } from "bun:sqlite";

for (const mode of ["predicate", "ambiguous"]) {
  for (const size of [1000, 5000, 10000]) {
    const db = new Database();
    db.exec(`
      CREATE TABLE items(id INTEGER PRIMARY KEY, amount INTEGER);
      CREATE TABLE audit(k INTEGER PRIMARY KEY, amount INTEGER, note TEXT);
    `);
    const seed = db.prepare("INSERT INTO audit VALUES(?, 0, 'seed')");
    db.transaction(() => {
      for (let i = 1; i <= size; i++) seed.run(i);
    })();
    const body = mode === "predicate"
      ? "UPDATE audit SET amount=new.amount WHERE (k BETWEEN 2 AND 4 OR k=8) AND note='seed';"
      : "INSERT INTO audit VALUES(new.id*3+20000, new.amount, 'added');";
    db.exec("CREATE TRIGGER log AFTER INSERT ON items BEGIN " + body + " END");
    let events = 0;
    const ids = [2, 3, 4, 8];
    const hook = (conn, table, id) => {
      if (table !== "audit") return;
      const expected = mode === "predicate" ? ids[events % 4] : (events + 1) * 3 + 20000;
      if (id !== expected) throw Error("Unexpected row ID " + id);
      events++;
    };
    db.onUpdate = hook;
    db.onInsert = hook;
    const insert = db.prepare("INSERT INTO items(amount) VALUES(?)");
    const batch = db.transaction(() => {
      for (let i = 1; i <= 100; i++) insert.run(i);
    });
    const start = Bun.nanoseconds();
    batch();
    const ms = (Bun.nanoseconds() - start) / 1e6;
    if (events !== (mode === "predicate" ? 400 : 100)) throw Error("Missing notifications");
    console.log(mode, size, ms, events);
    db.close();
  }
}
