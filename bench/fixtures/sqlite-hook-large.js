// Run with build/bin/bbun bench/fixtures/sqlite-hook-large.js.
import { Database } from "bun:sqlite";

const hooks = !Bun.argv.includes("--no-hooks");
for (const mode of ["insert", "update", "delete"]) {
  const db = new Database();
  db.exec(`
    CREATE TABLE items(id INTEGER PRIMARY KEY, amount INTEGER);
    CREATE TABLE audit(k INTEGER PRIMARY KEY, amount INTEGER, payload BLOB);
  `);
  const seed = db.prepare("INSERT INTO audit VALUES(?,0,zeroblob(1024))");
  db.transaction(() => {
    for (let i = 1; i <= 10000; i++) seed.run(i);
  })();
  const bytes = db.query("PRAGMA page_count").values()[0][0] *
    db.query("PRAGMA page_size").values()[0][0];
  if (!(bytes > 8 * 1024 * 1024)) throw Error("Database too small");
  const body = mode === "insert"
    ? "INSERT INTO audit VALUES(new.id*3+20000,new.amount,zeroblob(1024));"
    : mode === "update"
      ? "UPDATE audit SET amount=new.amount WHERE k=new.id*3;"
      : "DELETE FROM audit WHERE k=new.id*3;";
  db.exec("CREATE TRIGGER log AFTER INSERT ON items BEGIN " + body + " END");
  let events = 0;
  const hook = (conn, table, id) => {
    if (table !== "audit") return;
    const expected = ++events * 3 + (mode === "insert" ? 20000 : 0);
    if (id !== expected) throw Error("Unexpected row ID " + id);
  };
  if (hooks && mode === "insert") db.onInsert = hook;
  if (hooks && mode === "update") db.onUpdate = hook;
  if (hooks && mode === "delete") db.onDelete = hook;
  const insert = db.prepare("INSERT INTO items(amount) VALUES(?)");
  const batch = db.transaction(() => {
    for (let i = 1; i <= 10; i++) insert.run(i);
  });
  const start = Bun.nanoseconds();
  batch();
  const ms = (Bun.nanoseconds() - start) / 1e6;
  if (hooks && events !== 10) throw Error("Missing notifications");
  console.log(mode, bytes, ms, events);
  db.close();
}
