// Run with build/bin/bbun bench/fixtures/sqlite-hooks.js.
// Time a fixed batch after populating both tables outside the timed region.
import { Database } from "bun:sqlite";

for (const initialRows of [1000, 5000, 10000]) {
  const db = new Database();
  db.exec(`
    CREATE TABLE items(id INTEGER PRIMARY KEY, amount INTEGER);
    CREATE TABLE audit(id INTEGER PRIMARY KEY, item INTEGER);
    CREATE TRIGGER log AFTER INSERT ON items BEGIN
      INSERT INTO audit(item) VALUES(new.id);
    END;
  `);
  const insert = db.prepare("INSERT INTO items(amount) VALUES(?)");
  const batch = db.transaction(count => {
    for (let i = 0; i < count; i++) insert.run(i);
  });
  batch(initialRows);

  let events = 0;
  db.onInsert = () => events++;
  const start = Bun.nanoseconds();
  batch(100);
  const elapsedMs = (Bun.nanoseconds() - start) / 1e6;
  if (events !== 200) throw Error("Expected 100 direct and 100 trigger inserts");
  console.log(initialRows, elapsedMs, events);
  db.close();
}
