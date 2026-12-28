// Run with build/bin/bbun bench/fixtures/sqlite-hook-unbounded.js [--no-hooks].
import { Database } from "bun:sqlite";

const hooks = !Bun.argv.includes("--no-hooks");
for (const mode of ["random", "update", "delete", "field-update", "field-delete"]) {
  const db = new Database();
  db.exec(`
    CREATE TABLE source(id INTEGER PRIMARY KEY);
    CREATE TABLE audit(k INTEGER PRIMARY KEY, v INTEGER, payload BLOB);
  `);
  const field = mode.startsWith("field-");
  const remove = mode.endsWith("delete");
  const seed = db.prepare("INSERT INTO audit VALUES(?,?,zeroblob(1024))");
  db.transaction(() => {
    for (let i = 1; i <= 10000; i++) seed.run(i, field ? i : 0);
  })();
  const bytes = db.query("PRAGMA page_count").values()[0][0] *
    db.query("PRAGMA page_size").values()[0][0];
  if (!(bytes > 8 * 1024 * 1024)) throw Error("Database too small");

  // Give each random key its own interval to rule out collisions.
  // No declared index. The first field lookup includes the cost of building one.
  const predicate = field ? "v%10000=new.id" : "k%10000=new.id";
  const body = mode === "random"
    ? "INSERT INTO audit VALUES(20000+new.id*1000+abs(random()%1000),new.id,NULL);"
    : remove
      ? "DELETE FROM audit WHERE " + predicate + ";"
      : "UPDATE audit SET v=-new.id WHERE " + predicate + ";";
  db.exec("CREATE TRIGGER log AFTER INSERT ON source BEGIN " + body + " END");
  const ids = [];
  const hook = (conn, table, id) => { if (table === "audit") ids.push(id); };
  if (hooks) {
    if (mode === "random") db.onInsert = hook;
    if (mode.endsWith("update")) db.onUpdate = hook;
    if (remove) db.onDelete = hook;
  }
  const insert = db.prepare("INSERT INTO source VALUES(?)");
  let first = 0;
  let repeated = 0;
  const batch = db.transaction(() => {
    const begin = Bun.nanoseconds();
    insert.run(1);
    const next = Bun.nanoseconds();
    for (let i = 2; i <= 10; i++) insert.run(i);
    first = (next - begin) / 1e6;
    repeated = (Bun.nanoseconds() - next) / 1e6;
  });
  const start = Bun.nanoseconds();
  batch();
  const ms = (Bun.nanoseconds() - start) / 1e6;
  const actual = remove
    ? db.query("SELECT id FROM source EXCEPT SELECT k FROM audit ORDER BY 1").values()
    : mode === "random"
      ? db.query("SELECT k FROM audit WHERE v>0 ORDER BY v").values()
      : db.query("SELECT k FROM audit WHERE v<0 ORDER BY k").values();
  if (actual.length !== 10) throw Error("Unexpected write count");
  if (hooks && ids.join(",") !== actual.join(",")) throw Error("Wrong hook IDs");
  console.log(mode, bytes, ms, ids.length, "first-ms", first, "next-nine-ms", repeated);
  db.close();
}
