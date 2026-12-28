// Run with build/bin/bbun bench/fixtures/sqlite-hook-writes.js.
// The sentinel keeps explicit inserts below the current maximum rowid.
import { Database } from "bun:sqlite";

for (const mode of ["explicit", "mixed"]) {
  for (const size of [1000, 5000, 10000]) {
    const db = new Database();
    db.exec(`
      CREATE TABLE items(id INTEGER PRIMARY KEY, amount INTEGER);
      CREATE TABLE audit(k INTEGER PRIMARY KEY, item INTEGER);
      INSERT INTO audit VALUES(1000000, 0);
    `);
    const seed = db.prepare("INSERT INTO audit VALUES(?, 0)");
    db.transaction(() => {
      for (let i = 1; i <= size; i++) seed.run(i);
    })();
    const body = mode === "explicit"
      ? "INSERT INTO audit(k,item) VALUES(new.id,new.amount);"
      : "UPDATE audit SET item=new.amount WHERE k=1000000; INSERT INTO audit(item) VALUES(new.id);";
    db.exec("CREATE TRIGGER log AFTER INSERT ON items BEGIN " + body + " END");
    let inserts = 0;
    let updates = 0;
    db.onInsert = (conn, table, id) => {
      if (table === "audit") {
        inserts++;
        const expected = mode === "explicit" ? size + inserts : 1000000 + inserts;
        if (id !== expected) throw Error("Wrong insert ID");
      }
    };
    db.onUpdate = (conn, table, id) => {
      if (table !== "audit" || id !== 1000000) throw Error("Wrong update ID");
      updates++;
    };
    const insert = db.prepare("INSERT INTO items VALUES(?, ?)");
    const batch = db.transaction(() => {
      for (let i = 1; i <= 100; i++) insert.run(size + i, i);
    });
    const start = Bun.nanoseconds();
    batch();
    const ms = (Bun.nanoseconds() - start) / 1e6;
    if (inserts !== 100 || updates !== (mode === "explicit" ? 0 : 100)) throw Error("Missing notifications");
    console.log(mode, size, ms, inserts, updates);
    db.close();
  }
}
