# Compatibility

The [Blood interpreter](../bbun/README.md) runs on Windows x64, Linux x64 and macOS ARM64. Use trusted scripts. They have access to local files and the network.

See the [CLI](cli.md) for running files, bundling and tests. Use the [package manager](packages.md) to install dependencies.

## 1.x support policy

The 1.x contract covers the documented CLI, lockfile reads and supported runtime APIs for trusted scripts on macOS ARM64, Linux x64 and Windows x64. Package probes cover the operations in the [test matrix](../tests/compat/README.md). Applications may use additional Bun or Node APIs outside that scope.

Patch releases fix defects. Minor releases add compatible features. Removing a documented feature, dropping a platform or requiring a lockfile migration calls for a major release with migration instructions. A security fix may reject previously accepted unsafe input in a patch. Release notes will identify affected workloads.

The latest 1.x release receives fixes while 1.x is current. Experimental APIs can change within 1.x. TLS and cryptographic integrations remain experimental and unaudited. Internal regression tests cover specific behavior. Independent security review remains open.

## Native providers

The 1.0 candidate uses [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28). The executable supplies [tls.awslc](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/tls/awslc) for TLS 1.3 clients and servers and [crypto.awslc](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/crypto/awslc) for cryptographic service requests, including PostgreSQL SCRAM. The crypto provider uses the reference Argon2 library for password hashing. Existing PHC records keep their encoded parameters. New Argon2id hashes use 65,536 KiB, two passes and one lane by default.

The native bindings run with the privileges of the hosting process. They remain experimental and unaudited. Local bcrypt, direct MySQL authentication hashes and npm archive SHA-512 continue to use their existing implementations. `bbun doctor --json` identifies the providers in a build. Release archives include `build.json` with the target-specific archive digest.

## Runtime changes in [0.9.0](https://github.com/notacatco/bloody-bun/releases/tag/v0.9.0)

- Pass an `AbortSignal` to `fetch` or `Request`. A clone inherits cancellation. Use `signal: null` to detach a new request. A pre-aborted request rejects before dispatch. Cancellation during DNS lookup rejects the request while a blocking resolver can finish in the background.
- Use `AbortSignal.timeout(ms)` for a deadline. A shared controller can cancel several requests, including pending response body reads.
- Use `bytes()` and `arrayBuffer()` for binary bodies. The text codecs support UTF-8. Version 0.9.0 adds `Buffer.from`, `Buffer.concat`, `Buffer.isBuffer` and `Buffer.byteLength`.
- The Node adapters cover event listeners, basic stream pipelines, buffered HTTP, `util` helpers, `AsyncLocalStorage`, and UTF-8 directory listings. HTTP listeners use loopback. `readdir` returns names only. Child processes use direct command arrays and Bun streams. See the [behavior tests](../tests/src/node_compat_tests.blood) for the supported subset.
- `URL` resolves relative paths and exposes live `searchParams`. Parameter iterators use a snapshot. Some component setters differ from Bun.

```js
const url = new URL("/items", "http://127.0.0.1:3000");
url.searchParams.set("limit", "10");
const response = await fetch(url.href, { signal: AbortSignal.timeout(1500) });
console.log((await response.bytes()).length);
```

## Runtime changes in [0.9.1](https://github.com/notacatco/bloody-bun/releases/tag/v0.9.1)

- Same-process HTTPS now runs certificate verification. Upgrade from 0.9.0 if you fetch from your own HTTPS listener.

- The [Node HTTP adapter](../bbun/src/node_http.blood) streams response chunks on demand. The writable side tracks outstanding bytes and signals `drain`. Single calls to `end(data)` can send a fixed-length response. Request uploads and incoming request bodies remain buffered. Listeners use IPv4 loopback.
- [Stream tests](../tests/src/node_streaming_tests.blood) cover `Readable.fromWeb`, cancellation, byte and object watermarks, and callback and promise pipelines. The implementation covers a subset of Node streams.
- Pass `{withFileTypes: true}` to `fs.readdirSync` or `fs.promises.readdir` for directory entries, including recursive listings. Special device types have limited classification.
- `URLSearchParams` iterators now observe changes until exhaustion. `TextDecoder` adds UTF-16LE, UTF-16BE and Windows-1252. `Buffer` adds UTF-16LE. See the [Bun comparison cases](../tests/src/api_parity_tests.blood).

## Runtime changes in 1.0.0

- The HTTP client pools up to 512 idle connections. The loopback listener has 1,024 slots.
- For HTTPS, pass a PEM string, byte view, Bun file or array in `fetch(url, {tls: {ca}})`. These roots replace system roots for this request. The pool separates trust stores. Certificate verification stays enabled. Custom identity callbacks and mutual TLS are unsupported.
- Node HTTP agents enforce socket limits and handle cancellation. Requests share the underlying fetch pool. The request socket exposes lifecycle events with limited socket operations. Incoming server uploads stream on demand with a fixed `Content-Length` up to 1 MiB. Outbound uploads remain buffered. Chunked request bodies are unsupported.
- The [compatibility matrix](../tests/compat/README.md) requires 100 npm probes and 15 application fixtures. The [fixed JavaScript cases](../tests/fuzz/README.md) include control flow, asynchronous ordering and URL setters.
- The [Node module adapter](../bbun/src/node_module.blood) supports CommonJS lookup, compilation and `createRequire` for absolute filenames. File URL arguments remain unsupported.
- `atob` and `btoa` work with binary strings. `crypto.getRandomValues` fills integer typed arrays up to 65,536 bytes with system randomness.

## Unreleased changes

The [compatibility matrix](../tests/compat/README.md) now checks 207 npm operations and 30 application fixtures. Buffered fetch uploads transfer ownership to the HTTP worker. Only GET and HEAD retry stale connections. An explicit bundle containing ambiguous self-issued leaf pins may retain an upload snapshot for [another verification attempt](tls-review.md#same-subject-certificates) before transmission.

CommonJS respects getters on `module.exports`. The path module exposes `path.posix`. `Error.captureStackTrace` supports constructor skipping and structured frames through `Error.prepareStackTrace`. Frame line and column numbers are unavailable.

The experimental `node:crypto` subset includes `createHmac("sha256", key)` with chained updates and a single digest, plus `timingSafeEqual` for equal-length byte views. Updates buffer up to 256 MiB per operation. The [package probes](../tests/compat/probes.json) cover cookie signing, verification and rejection of an altered value.

### Node HTTP and HTTPS uploads

Use `http.request()` or `https.request()` with `POST`, `PUT`, `PATCH` or `DELETE`. Call `flushHeaders()` to send the request head before the first write. Supply a byte count in `Content-Length` or let the client use HTTP/1.1 chunked transfer encoding. The request emits `continue` on a 100 response. After `write()` returns false, wait for `drain` before resuming production.

The [upload transport](../bbun/src/node_upload.blood) uses a dedicated connection per stream and retains the agent's concurrency limit. It sends slices up to 64 KiB and closes the connection after the response. End-only requests without explicit framing still use the fetch pool. The Node server accepts fixed-length and chunked uploads up to 1 MiB of decoded data on IPv4 loopback.

Streamed request sockets expose `localPort`, `pending`, `connecting`, `readyState` and the `connect`, `ready`, `timeout` and `close` events. They remain request-scoped handles with limited operations. Raw TCP access and per-agent connection pools remain unsupported. See the [Blood cases](../tests/src/node_upload_tests.blood) and [wire tests](../tools/test-web.py).

The experimental [HTTPS client](../bbun/src/node_upload_tls.blood) supports `node:https` and `https` with `request`, `get`, `Agent` and `globalAgent`. It checks the URL host and uses system roots by default. An explicit `ca` PEM string, buffer or list replaces those roots for the request. A request can override an agent's CA. Streamed sockets emit `secureConnect` after verification. Disabling verification, overriding identity, client credentials and `https.createServer()` remain unsupported. TLS is unaudited. Use disposable credentials in isolated development environments.

## ECMAScript

The Blood 0.0.28 candidate passed **103,970 of 103,970 scenarios (100%)** from [Test262 revision 3bdf15a6](https://github.com/tc39/test262/tree/3bdf15a6e251c469fea90cc613486b84272785a7) on macOS ARM64. Each applicable mode counts separately. All 54,111 files ran with zero skips, failures, crashes or timeouts.

| Suite directory | Scenarios passed |
| --- | ---: |
| Language | 45,015 |
| Built-ins | 47,703 |
| Intl402 | 6,872 |
| Staging | 2,791 |
| Annex B | 1,353 |
| Harness | 236 |

The earlier [three-platform run](https://github.com/notacatco/bloody-bun/actions/runs/52640805083) at `24d829b` passed the same revision on macOS ARM64, Linux x64 and Windows x64 using Blood 0.0.22. Both runs used [three workers](../bbun/README.md#test262). The results apply to this suite revision. See [runtime boundaries](#boundaries).

### Comparisons with Bun

The [language suite](../tests/src/ecmascript_tests.blood) compares 22 scripts with Bun, then executes all 22 in a single bundle on both runtimes. It also checks that 12 invalid snippets fail before the first statement runs.

| Area | Examples checked |
| --- | --- |
| Scope and control flow | Function hoisting, access before initialization, loop closures, switch fallthrough and returns through `finally` |
| Objects and functions | Constructor prototypes, class inheritance, getters, bound receivers and rethrown errors |
| Expressions | Destructuring, nested templates, optional chains that skip arguments and logical assignments that evaluate a key once |
| Arrays and collections | Holes in `map` and `slice`, object identity and insertion order in Map and Set |
| Strings and numbers | UTF-16 indexing, code point iteration, numeric separators and bitwise conversions |

After building, run `(cd tests && blood test -k ecmascript: && blood test -k conformance:)`. The [additional comparisons](../tests/src/conformance_tests.blood) cover BigInt arithmetic, Unicode escapes, private fields, property descriptors, reflection, generators, iterator helpers, promises, dynamic evaluation, regular expressions, dates and typed arrays.

## Runtime APIs

| Feature | Supported behavior |
| --- | --- |
| `import` and `export` | Local default, named, namespace and side-effect imports, re-exports, dynamic import, entry-level await and import.meta.main/path/dir/file/dirname/filename/url/require |
| JSX and TSX | Classic React.createElement and React.Fragment lowering, component members, spread props, text, nested expressions and comments. Bring a React binding in every JSX module. |
| TypeScript | .ts, .mts and .cts files with erasable syntax, including interfaces, generic arguments, annotations, type-only imports, as and satisfies |
| `require` | Local relative or absolute paths with JS, TS, JSON, TOML and YAML extension lookup. Per-context module and resolution caches. |
| Node built-ins | Platform-aware path operations and path/posix, process.cwd(), process.env property reads and local overrides, fs.existsSync, UTF-8 fs.readFileSync and fs/promises.readFile, timers and timers/promises.setTimeout. Both bare and node: names work. |
| Installed dependencies | Scoped and plain packages, main/module fields, exact exports and ordered bun/node/import/require/default conditions |
| `Bun.file(path)` | Worker-backed text(), json(), exists(), bytes(), arrayBuffer() and write() |
| `Bun.escapeHTML` | Escape five HTML characters and preserve UTF-16 code units |
| `Bun.sleepSync`, `Bun.nanoseconds` | Millisecond sleep and elapsed monotonic time from engine setup |
| HTTP server | Bun.serve with a loopback listener, port selection, fetch handlers and stop() |
| HTTP client | Concurrent HTTP and HTTPS fetch, Brotli decoding, Response, Headers, UTF-8 text and JSON |
| Timers | `Bun.sleep`, `queueMicrotask`, timeouts and intervals with cancellation, callback arguments and ref/unref |
| `Bun.argv`, `process.argv` | Synthetic binary name, input path or [eval], then user arguments |
| `console.log`, `console.error` | Space-separated string conversion |
| `process.exitCode`, `process.exit(code)` | Set the final status or exit immediately. Use an integer from 0 to 255. |

## PostgreSQL, MySQL and Redis

Import `sql`, `SQL`, `redis` and `RedisClient` from `"bun"` or access them on `Bun`. The defaults read `DATABASE_URL` (falling back to `POSTGRES_URL`) and `REDIS_URL`. Without configuration they use local PostgreSQL on port 5432 and Redis on port 6379.

```js
import { SQL, RedisClient } from "bun";

const db = new SQL(process.env.DATABASE_URL, { max: 2 });
const cache = new RedisClient(process.env.REDIS_URL);
try {
  const name = "O'Brien";
  const [rows, visits] = await Promise.all([
    db`select ${name}::text as name`,
    cache.incr("visits"),
  ]);
  console.log(rows[0].name, visits);
} finally {
  await db.close();
  cache.close();
}
```

Four workers handle network I/O per interpreter run. A worker owns its sockets and executes requests in order. The interpreter processes timers and promise reactions while waiting for replies. Different clients can share a worker, so a slow command can delay other requests on that worker.

Each client opens connections on demand and reuses them. Set `max` to an integer from 1 through 4, either alongside `url` in an options object or as the second argument above. PostgreSQL defaults to four. Redis defaults to one to preserve command order. Higher limits allow concurrent commands to finish out of order. Use one connection for session state, temporary tables and ordered Redis commands. Excess requests queue. Closing drains outstanding work. A blocking server command can delay shutdown.

Both clients accept `timeout` in milliseconds (default 30000) and `maxPending` (default 256 per client, including active requests). The interpreter rejects excess submissions with `QueueFullError` and caps ordinary submissions at 4096 across clients. Deadlines include queue time. Redis uses read and write timeouts and PostgreSQL gets a startup statement timeout unless the URL sets one.

Call `cancel()` on the promise returned by a query or Redis command. Cancellation rejects with `AbortError` and skips queued work. For a request already sent, cancellation or a local timeout stops the caller waiting. The server may still execute the request. Workers drain replies before reusing a socket. A stalled PostgreSQL transport can still delay shutdown.

### PostgreSQL

Tagged queries reuse prepared statements on each PostgreSQL connection. Set `prepare: false` to disable caching. For bulk inserts, pass an array of objects.

```js
await db`insert into people ${db(rows, "name", "age")} returning id`;
```

The helper quotes column names and binds each value. Omit the column list to use the first row’s keys.

Template values bind as parameters. Pass scalar values, null, or typed arrays for `bytea`. For SQL text or a file with placeholders, use `await db.unsafe("select $1::int as n", [42])` or `await db.file("query.sql", [42])`. Files resolve from the working directory. Send one statement per query.

Results are arrays of named rows with `command` and `count`. Booleans, 16-bit and 32-bit integers, floats, JSON and JSONB decode to JavaScript values. Binary columns return `Uint8Array`. Other non-null types arrive as strings, including bigint and numeric.

`await db.begin(async tx => { ... })` pins the callback to one connection. It commits on success and rolls back on failure. Use the supplied `tx` for every query in the transaction. A second transaction on the same client is rejected while the first is active. Queries outside the callback need a spare connection.

### MySQL

Use a `mysql://user:password@host:3306/database` URL with `Bun.SQL`. The MySQL 8 adapter shares the worker pool, queue limits and transaction callbacks. Template values use server-side prepared statements. Use `?` placeholders in `unsafe` and `file`. Bulk inserts accept the same row objects as PostgreSQL.

```js
const db = new Bun.SQL(process.env.MYSQL_URL, { max: 2, tls: true });
const rows = await db`SELECT name FROM users WHERE id = ${42}`;
await db.close();
```

Enable TLS with `tls: true` or `?ssl-mode=VERIFY_IDENTITY`. The client requests TLS before sending the login and verifies the certificate chain and server identity. It uses the system trust store by default. For a private CA, pass `tls: { ca: pemText, serverName: "db.example.org" }` or add `&ssl-ca=/path/to/ca.pem` to the URL. A failed TLS connection never retries over plaintext. Blood's TLS implementation is experimental and supports TLS 1.3.

MySQL 8 `caching_sha2_password` supports cached authentication and full authentication over verified TLS. Without TLS, empty passwords and cached authentication still work. A server requesting full authentication on an unencrypted connection gets an error. The driver does not implement RSA password exchange or client certificates.

Statements and individual result packets must be smaller than 16,777,215 bytes. Use one statement per call. BIGINT and DECIMAL columns return strings to preserve precision.

Set `BBUN_TEST_MYSQL_URL` to a disposable MySQL 8 database with permission to create temporary tables and run `cd tests && blood test -k mysql:`. Set `BBUN_TEST_MYSQL_TLS_URL` to a verified TLS URL to additionally check hostname rejection, cipher negotiation and multi-record I/O.

### Redis

Use string, counter, expiry, hash, list, set and sorted set methods or `await cache.send("PING", [])` for a single reply. Bulk strings decode as UTF-8. The bbun extension `await cache.pipeline([["SET", "visits", "0"], ["INCR", "visits"]])` sends a batch on one connection and returns replies in command order. A server error rejects the batch after replies drain. Later commands in the batch can still execute. Pipelines provide no transaction guarantees.

Use `await cache.transaction([["SET", "visits", "0"], ["INCR", "visits"]])` for a MULTI/EXEC batch on one connection. A command rejected while queueing discards the batch. Runtime command failures inside EXEC can still leave other writes applied.

Use `await cache.subscribe("events", (message, channel) => console.log(channel, message))` and `await cache.unsubscribe("events")`. Subscriptions use RESP3 and check for messages every 25 ms while idle. Close or unsubscribe to let the interpreter exit.

The pinned Blood [pg](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/pg) and [redis](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/redis) packages flag TLS and cryptography as early pre-alpha and unaudited. This includes PostgreSQL SCRAM authentication. Use development services only.

Set `BBUN_TEST_POSTGRES_URL` and `BBUN_TEST_REDIS_URL` to disposable test services and run `blood test -k clients:` inside `tests/` for live integration tests.

## UUIDs

`crypto.randomUUID()` and the named `randomUUID` export from `node:crypto` generate version 4 UUIDs. `Bun.randomUUIDv7()` produces time-ordered UUIDs using Blood's per-interpreter sequence. Supported encodings are `hex` (default), `base64`, `base64url` and `buffer` (a Uint8Array). The optional second argument sets Unix milliseconds. Explicit timestamps use independent random suffixes.

## SQLite

`bun:sqlite` uses Blood’s [bsqlite](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/bsqlite) engine. Import `Database` as a default or named export, or use `const { Database } = require("bun:sqlite")`. Bundles leave this module external, so run them with `bbun` or Bun.

```js
import { Database } from "bun:sqlite";

const db = new Database(":memory:");
try {
  db.exec("CREATE TABLE notes(id INTEGER PRIMARY KEY, title TEXT)");
  const add = db.prepare("INSERT INTO notes(title) VALUES (?)");
  const save = db.transaction(titles => {
    for (const title of titles) add.run(title);
  });
  save(["First", "Second"]);
  const find = db.query("SELECT title FROM notes WHERE id = $id");
  console.log(find.get({ id: 2 }).title);
  // Second
} finally {
  db.close();
}
```

| API | Supported behavior |
| --- | --- |
| `new Database(path, options)`, `Database.open(path, options)` | Omit the path or pass `:memory:` for a private database. A file path opens a SQLite 3 file. Options include `readonly`, `create`, `strict` and `safeIntegers`. |
| `db.exec(sql)`, `db.run(sql, ...values)` | Execute SQL and return `changes` and `lastInsertRowid`. Scripts with several statements take no bindings. |
| `db.query(sql)`, `db.prepare(sql)` | Query caches up to 20 statements per database. Prepare creates a separate statement. `db.clearQueryCache()` finalizes cached statements. |
| `stmt.get()`, `all()`, `values()`, `iterate()` | Return the first row or null, an array of rows, arrays of column values, or an iterator over materialized rows. |
| `stmt.run()`, `stmt.safeIntegers(true)` | Bind positional values, arrays, or named parameters. Read 64-bit integers as BigInt with safe integers enabled. Blobs return Uint8Array values. |
| `db.transaction(fn)` | Wrap a synchronous callback. A thrown exception rolls back the transaction. Nested calls use savepoints. Supports deferred, immediate and exclusive modes. |
| `db.serialize("main")` | Return a fresh Uint8Array containing a SQLite 3 database image. The snapshot includes pending changes on this connection. |
| `Database.deserialize(bytes, options)`, `new Database(bytes, options)` | Copy a typed array or ArrayBuffer into a private database. Pass `true` to `deserialize` for a read-only copy, or supply an options object. |
| `db.function(name, [options], callback)` | Register a synchronous scalar function on this connection. The callback's declared arity determines the argument count. Use `varargs: true` for variable arguments and `safeIntegers: true` to receive integers as BigInt. |
| `db.aggregate(name, options)` | Register a synchronous aggregate. Supply `step(state, ...values)` and optionally `start`, `result(state)`, `inverse(state, ...values)`, `safeIntegers` and `varargs`. Returns the database. |
| `db.onInsert`, `db.onUpdate`, `db.onDelete` | Assign a callback receiving `(database, table, rowid, schema)`. Assign `null` or `undefined` to remove it. Row IDs are BigInt when the database uses safe integers. |
| `stmt.finalize()`, `db.close()` | Close explicitly or use block-scoped `using`. Closing a database finalizes its statements and rolls back pending work. |

```js
const db = new Database();
db.exec("CREATE TABLE items(price INTEGER); INSERT INTO items VALUES (12)");
const copy = Database.deserialize(db.serialize(), { readonly: true });
db.close();

copy.function("discount", (price, amount) => price - amount);
console.log(copy.query("SELECT discount(price, ?) AS total FROM items").get(2).total);
// 10
copy.close();
```

Snapshots contain data and schema. Register callbacks separately on each copy. The runtime handles scalar calls in individual SQL statements. Simple SELECT columns run on the selected rows. Predicates and embedded expressions use an additional query and bind results by integer rowid. These cases may invoke callbacks for extra rows and are limited to 32,766 bindings per statement. Use pure callbacks. Scalar functions have limited support for complex joins and grouped queries. The runtime accepts `deterministic`, `directOnly` and `innocuous` as boolean options without applying SQLite planner or security flags.

### Aggregates and change hooks

```js
const db = new Database();
db.exec("CREATE TABLE sales(team TEXT, amount INTEGER)");
db.onInsert = (connection, table, rowid, schema) => {
  console.log(schema, table, rowid);
};
db.run("INSERT INTO sales VALUES (?, ?), (?, ?)", "north", 12, "north", 8);
db.onInsert = null;

db.aggregate("sumSquares", {
  start: 0,
  step: (total, amount) => total + amount * amount,
});
console.log(db.query("SELECT team, sumSquares(amount) AS score FROM sales GROUP BY team").all());
// [{ team: "north", score: 208 }]
db.close();
```

Use a `start` factory for mutable state such as an array. Each group and window partition gets its own accumulator. Returning `undefined` from `step` retains the current state. Empty groups pass the initial value to `result`. Define `inverse` to remove rows from a sliding frame.

```js
db.aggregate("runningTotal", {
  start: 0,
  step: (sum, amount) => sum + amount,
  inverse: (sum, amount) => sum - amount,
});
const teams = db.query(`
  SELECT team, runningTotal(amount) AS total FROM sales
  GROUP BY team HAVING total >= ? ORDER BY total DESC
`).all(10);
const recent = db.query(`
  SELECT team, runningTotal(amount) OVER (
    PARTITION BY team ORDER BY rowid ROWS 2 PRECEDING
  ) AS lastThree FROM sales ORDER BY rowid
`).all();
```

The adapter uses SQLite's `group_concat` to materialize typed argument groups. For `HAVING`, ordering and outer filters, it evaluates the JavaScript aggregate first and binds the results back into the query. Use deterministic inputs because the query reads the groups again. Each staged group takes two of the 32,766 available bindings. Mixing custom scalar and aggregate calls in one statement remains unsupported.

Hooks run synchronously after a successful statement and before the method returns. A failed statement discards its pending events. Rolling back a transaction later leaves earlier notifications intact.

The bsqlite row observer records the table, operation and row ID as each write is applied. Direct writes, upserts, triggers and foreign-key actions share one queue in execution order. Repeated writes to a row each produce a notification, including updates that leave its values unchanged. Hooks cover main-schema rowid tables. SQLite’s truncate optimization can skip unfiltered delete notifications.

Notification memory grows with the number of writes in the statement. The trigger itself can scan a table to evaluate an unbounded predicate. Recording notifications adds no table scans or database snapshots, and expressions such as `random()` run only as part of the original SQL.

For updates and deletes on ordinary rowid tables, the write planner can seek directly to a computed integer key or skip between potential matches for sparse filters such as `k % 10000 = new.id`. The modulo comparison must lead the filter and use an integer row ID or its alias. SQLite checks the full predicate at each candidate and collects matching IDs in order before applying changes.

For repeated writes on a column without a declared index, the first eligible scan builds a temporary lookup of row IDs. This works for integer equality, binary text equality and integer modulo equality, including the first term of an `AND` filter. Later writes recheck the full predicate on candidate rows in row ID order. For example, `WHERE v % 10000 = new.id` can reuse the same lookup across different values of `new.id`.

Each connection keeps up to eight temporary indexes across tables, columns and modulo divisors. They share 2,097,152 row slots. Capacity grows in powers of two, and the least recently used indexes are evicted when either limit is reached. Each index covers up to 1,048,576 rows in row ID order. On larger tables, the engine checks indexed candidates first and scans the remaining range.

Writes maintain all affected indexes without changing the database schema. Rollback, schema changes or writes the indexes cannot track cause a rebuild on the next eligible scan. Dense matches and unsupported predicates still use sequential scans. The scanner reads directly from the current B-tree page when possible, loading full records for overflow values and older rows that need column defaults.

The first three benchmarks time 100 writes each. The two hook benchmarks with 10,000 rows time 10 writes per operation and accept `--no-hooks` to measure the trigger alone.

- `build/bin/bbun bench/fixtures/sqlite-hooks.js` covers automatic IDs.
- `build/bin/bbun bench/fixtures/sqlite-hook-writes.js` covers explicit IDs and mixed writes.
- `build/bin/bbun bench/fixtures/sqlite-hook-predicates.js` covers compound predicates and computed IDs.
- `build/bin/bbun bench/fixtures/sqlite-hook-large.js` covers computed keys on 10,000 rows with 1 KiB blobs.
- `build/bin/bbun bench/fixtures/sqlite-hook-unbounded.js` checks random insert IDs and compares modulo filters on a primary key and an unindexed column for updates and deletes. It reports the first write and the next nine separately.
- `build/bin/bbun bench/fixtures/sqlite-multi-index.js` times the first two writes and the next 22 alternating writes on 160,000 rows. Pass `--large` to exercise both the indexed range and the uncached tail on 1,050,000 rows.

Extension loading remains unsupported. Blood’s SQL dialect and locking rules apply. In particular, rollback-mode writers hold an exclusive lease until close. Close a writable connection before opening the same file with another engine.

## TOML and YAML

Import `.toml`, `.yaml` and `.yml` files directly. The default export and `require()` share the parsed value. Top-level mapping keys are available as named imports. Dynamic `import()` returns a namespace with a `default` export. The bundler embeds the data at build time.

```js
import config, { server } from "./config.toml";
import jobs from "./jobs.yaml";

console.log(server.port, jobs.length);
const text = Bun.TOML.stringify(config);
const parsed = Bun.TOML.parse(text);
const yaml = Bun.YAML.stringify(jobs, null, 2);
console.log(Bun.YAML.parse(yaml));
```

TOML dates and times use Temporal values. Bundles fall back to strings on hosts without Temporal. `Bun.TOML.stringify` expects a top-level object and rejects null values.

YAML supports scalar keys, nested mappings, sequences, aliases, merge keys and multiple documents. A multi-document stream returns an array. Stringification defaults to compact flow style. Pass `null` and an indentation width for block style. Circular data and custom replacers are unsupported.

## File I/O

`await Bun.write(path, data)` creates missing parent directories by default and returns the number of bytes written. Pass `{createPath: false}` to require an existing parent. Both the destination and the source can be `Bun.file(path)` objects. File handles also expose `name`, `size`, `bytes()`, `arrayBuffer()` and `write(data)`. Copies buffer the entire source before opening the destination.

The `node:fs` adapter supports `writeFileSync`, `appendFileSync` and the matching `node:fs/promises` functions. Use UTF-8 strings, ArrayBuffers or views, and flags `w`, `wx` or `a`. Without a text encoding, reads return a Uint8Array. Buffer instance methods, Node streams and file descriptors remain open. Promise-based file operations use up to four workers. Writes snapshot mutable byte views before returning. Await each write before reading or overwriting the same path. The size getter and Sync methods run on the JavaScript thread. Ordinary writes can truncate existing files and are not atomic.

`Buffer.alloc(size, numericFill)` and `Buffer.allocUnsafe(size)` return Uint8Array views. Both initialize their storage. The `node:buffer` module exports the same Buffer object. Use `require("node:crypto").randomFillSync(view, offset, size)` to fill a range with system randomness.

## HTTP

Run `bbun bench/fixtures/server.ts` and request the printed URL from another process. Use `port: 0` to select a free port. The default is 3000.

The [server loop](../bbun/src/reactor.blood) polls up to 1,024 active IPv4 loopback HTTP or HTTPS connections. It can accept another request while a client sends a partial body, a handler awaits a promise, or a stream waits for its next chunk. Each connection holds its own request and response state across garbage collection. A rejected handler returns HTTP 500. Calling `stop()` stops new accepts and allows running handlers to finish.

HTTP/1.1 connections stay open across requests, including HTTPS. The server processes pipelined requests in order and closes idle connections after five seconds. At capacity, the oldest idle connection yields its slot for a new client. HTTP/1.0, a `Connection: close` header on either side, or a stopped listener closes the connection after the current response.

JavaScript runs on one thread. CPU work and synchronous I/O can delay every connection. Plain HTTP to the same interpreter’s listener can dispatch directly to its handler. Since 0.9.1, same-process HTTPS uses the TLS client and verifies certificates. External fetches use Blood’s HTTP client. Use this server for local development.

### Outbound I/O

External HTTP and HTTPS requests share a [nonblocking client](../bbun/src/fetch_reactor.blood). On Windows, two workers split bursts in groups of 16 with up to 256 idle sockets each. Smaller bursts stay on the first worker. Linux and macOS use one worker. Each stream stays on its original worker through cancellation and cloning. DNS lookups run separately. Version 1.0.0 pools up to 512 idle connections in total, with a 30-second idle timeout. Use `fetch(url, {keepalive: false})` for a fresh connection that closes after the response.

Plain fixed-length and chunked responses resolve when headers arrive. Call `response.text()`, `response.json()` or `response.body.getReader()` to consume the body. Cancel an unwanted body with `await response.body.cancel()`. A truncated transfer rejects the read. Brotli responses still require full decoding before delivery.

Clone an unread, unlocked fetch response with `response.clone()`. Each branch reads independently and can be canceled separately. Slow branches retain unread bytes until consumed, canceled or collected. Acquiring a reader locks the stream. Reading or canceling it sets `bodyUsed`, even after the lock is released.

`await Bun.dns.lookup("localhost", {family: 4})` returns an array of records with `address`, `family` and `ttl`. Omit the family for both IPv4 and IPv6. The system resolver supplies addresses without TTLs, so each record reports zero. Two workers handle explicit lookups and WebSocket hostname resolution.

### Local HTTPS

Pass a PEM certificate chain and matching unencrypted private key as strings, byte views or files. Blood’s TLS library is experimental and unaudited. Use it for local development only.

```js
const server = Bun.serve({
  port: 0,
  tls: { cert: Bun.file("cert.pem"), key: Bun.file("key.pem") },
  fetch(req) { return new Response(req.url) }
});
console.log(server.url);
```

The listener supports HTTP/1.1 over TLS 1.3. WebSocket upgrades require plain HTTP. A failed handshake closes the peer and leaves the listener running. To exercise TLS, connect from a separate process.

### Streaming responses

Pass a `ReadableStream` to `Response` for HTTP/1.1 chunked transfer. The server writes each chunk before pulling another. This example produces three chunks.

```js
Bun.serve({
  port: 3000,
  fetch() {
    let n = 0;
    return new Response(new ReadableStream({
      async pull(controller) {
        await Bun.sleep(100);
        controller.enqueue("tick " + ++n + "\n");
        if (n === 3) controller.close();
      }
    }), { headers: { "content-type": "text/plain" } });
  }
});
```

Streams accept strings and byte views. Readers support `read()`, `releaseLock()` and cancellation. A response created with a stream exposes it as `body`. Text and JSON consumption collects up to 16 MiB. External fetch exposes a reader for an unencoded body without a Content-Length header, including chunked transfer. Read chunks as Uint8Array values and call `reader.cancel()` to release a partially read response. Cancellation queues behind an active read and can wait for its timeout. Fixed-length responses, encoded responses and incoming request bodies buffer before delivery.

### WebSockets

```js
const server = Bun.serve({
  port: 0,
  fetch(req, server) {
    if (server.upgrade(req, { data: "echo: " })) return;
    return new Response("Expected a WebSocket", { status: 400 });
  },
  websocket: {
    message(ws, message) { ws.send(ws.data + message); }
  }
});
const client = new WebSocket("ws://127.0.0.1:" + server.port + "/");
client.onopen = () => client.send("hello");
client.onmessage = event => { console.log(event.data); client.close(); };
client.onclose = () => server.stop();
```

The server polls the listener and upgraded sockets together. It supports text, binary, fragmented messages, ping, pong and close frames. Messages are capped at 16 MiB. Validate the origin and authorize the request before calling `upgrade()`. The client supports plain `ws://` URLs and callback properties. DNS runs on workers. TCP connects and writes use nonblocking sockets. A slow peer pauses its own reads when 1 MiB of output is pending. The runtime closes a peer if queued frames exceed 16 MiB or a write stalls for ten seconds. Clients have five seconds to complete the handshake. Closed peer slots can be reused without routing stale callbacks to a new connection. TLS, extension negotiation and subprotocol selection are unsupported.

Run `python3 tools/test-web.py` from the project root after building to check chunk delivery and frame handling on loopback.

### Brotli responses

`fetch()` advertises `Accept-Encoding: br` by default. It preserves an explicit `Accept-Encoding` header and requests `identity` for range requests by default. A response with `Content-Encoding: br` is decoded before `text()` or `json()` reads it. The headers retain the original encoding and compressed length.

Both the compressed and decompressed bodies are limited to 16 MiB. Invalid Brotli streams, oversized bodies and stacked encodings containing `br` reject the fetch with a `TypeError`. HEAD requests and 204, 205 and 304 responses skip body decoding.

## Boundaries

Typed arrays and DataView share backing bytes, including across overlapping views. Each buffer can allocate up to 256 MiB. The runtime also bounds large array operations, regular expression matching and recursion.

Intl uses generated locale tables. Locale, collation and calendar coverage varies, especially outside the years covered by the bundled calendar data. Named time zones use system TZif files with a bundled fallback. Offsets beyond the recorded transitions can differ from future civil time rules.

The Test262 host runs agents cooperatively. Code that depends on parallel execution, weak-reference collection timing or particular job scheduling can behave differently on other engines.

The collector runs between server events and at [safe points in scripts](../bbun/src/script_gc.blood), including loop iterations, top-level statements and queued jobs. It tracks live objects, arrays, promises, reaction jobs, closures, byte stores and compact JSON records. A surviving view keeps its buffer alive. A retained JSON row can outlive its source array. Large JSON inputs and byte stores contribute to a 4 MiB allocation threshold. This threshold triggers a collection at the next safe point.

Native resources, class constructors and weak targets remain conservative roots. Nested loops preserve values held by their callers. A canceled operation retains its promise until the last worker reply arrives. Memory used by live objects and native resources can still grow.

The [timer queue](../bbun/src/timer_queue.blood) uses a FIFO for microtasks and a min-heap for delayed callbacks. Equal deadlines run in insertion order. The server processes up to 128 ready jobs per turn before polling sockets. Worker replies wake the server poller directly. If the platform cannot create a waker, the server checks pending work every millisecond. Synchronous handlers can delay timers and other requests. The interpreter limits call depth.

TypeScript annotations are erased without type checking. Use explicit type-only imports. JSX requires a React binding. Source maps, tsconfig path mappings and full TypeScript syntax remain open.

## References

[Bun CLI options](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/cli/Arguments.rs) · [Bun runtime APIs](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/api/BunObject.rs) · [Blood skill](https://github.com/anomalyco/blood/blob/5f7f56eba52d90930fcaed14f8f69a223786e7f2/skills/blood/SKILL.md)

## Passwords and hashing

`Bun.password.hash()` and `verify()` run password work on the worker pool. The synchronous variants are `hashSync()` and `verifySync()`. The default is Argon2id v19 with 65536 KiB of memory, two passes and one lane. Options include `algorithm` (argon2id, argon2i or argon2d), `memoryCost` and `timeCost`. Verification accepts PHC records up to 128 MiB, 10 passes and 16 lanes.

Use `{algorithm: "bcrypt", cost: 10}` for bcrypt. Hashing writes `$2b$` records with a fresh 16-byte salt. Verification accepts `$2a$`, `$2b$` and `$2y$`. The default cost is 10. Costs outside 4 through 15 are rejected to bound work on untrusted hashes. Inputs longer than 72 bytes are first hashed with SHA-512, matching [Bun’s bcrypt behavior](https://bun.com/docs/runtime/hashing).

Blood labels its cryptography early pre-alpha and unaudited. Use this implementation only in development.

`Bun.hash(data, seed)` and `Bun.hash.wyhash` use Wyhash. The other available noncryptographic hashes are `xxHash64`, `crc32` and `adler32`. They accept strings and byte views. The 64-bit results are BigInts.

## Subprocesses

Pass an argument array to `Bun.spawn(cmd, options)` or use `Bun.spawn({cmd, ...options})`. Options include `cwd`, a replacement `env`, and `pipe`, `inherit` or `ignore` for each standard stream. By default stdout is piped, stderr inherited and stdin ignored.

```js
const child = Bun.spawn(["bun", "--version"]);
console.log(await new Response(child.stdout).text());
console.log(await child.exited);
```

Piped stdin supports synchronous `write` and `end`. Children expose `pid`, `exitCode`, `signalCode`, `killed`, and `kill(signal)`. The default signal is SIGTERM. POSIX accepts signal names or numbers through 31, including 0 for a liveness check. Windows supports 0 and maps SIGTERM, SIGINT and SIGKILL to forced termination. Detached processes are unsupported.

Pass `signal: controller.signal` from an `AbortController` to cancel one or more asynchronous children. The next process poll delivers the configured signal once. An already aborted signal prevents launch and throws `AbortError`. `AbortSignal.timeout(ms)` and `AbortSignal.abort(reason)` are also available. These cancellation helpers currently apply to subprocesses.

Use `timeout` in milliseconds and an optional `killSignal` to signal a running child once. Synchronous timeouts terminate the process and throw a timeout error. If a signal terminates the child, `exited` resolves to 128 plus its number, `exitCode` stays null, and `signalCode` gives its name. A child that handles the signal and exits normally reports its own exit code. The optional callback receives `onExit(child, exitCode, signalCode, error)`.

`Bun.spawnSync` returns `success`, `exitCode`, and byte arrays for stdout and stderr. It ignores stdin and limits captured output to 16 MiB.
