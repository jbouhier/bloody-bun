# Compatibility

The [Blood interpreter](../engine/README.md) runs on Windows x64, Linux x64 and macOS ARM64. Use trusted scripts. They have access to local files and the network.

See the [CLI](cli.md) for running files, bundling and tests. Use the [package manager](packages.md) to install dependencies.

## ECMAScript

The Blood interpreter passed **103,970 of 103,970 scenarios (100%)** from [Test262 revision 3bdf15a6](https://github.com/tc39/test262/tree/3bdf15a6e251c469fea90cc613486b84272785a7) on December 26, 2026. The run covered every test file in that checkout, including Intl and staging. Each applicable mode counts separately. All 54,111 files ran with zero skips, failures, crashes or timeouts.

| Suite directory | Scenarios passed |
| --- | ---: |
| Language | 45,015 |
| Built-ins | 47,703 |
| Intl402 | 6,872 |
| Staging | 2,791 |
| Annex B | 1,353 |
| Harness | 236 |

The [full run](../engine/README.md#test262) used Blood 0.0.22 on macOS ARM64 and three workers. The result applies to this suite revision and platform. Test262 cannot cover every program or host behavior. See [runtime boundaries](#boundaries).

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
| `import` and `export` | Local default, named, namespace and side-effect imports, re-exports, dynamic import, entry-level await and import.meta.main/path/dir/file/dirname/filename/url |
| JSX and TSX | Classic React.createElement and React.Fragment lowering, component members, spread props, text, nested expressions and comments. Bring a React binding in every JSX module. |
| TypeScript | .ts, .mts and .cts files with erasable syntax, including interfaces, generic arguments, annotations, type-only imports, as and satisfies |
| `require` | Local relative or absolute paths with JS, TS and JSON extension lookup. Per-context module and resolution caches. |
| Node built-ins | Platform-aware path operations and path/posix, process.cwd(), process.env property reads and local overrides, fs.existsSync, UTF-8 fs.readFileSync and fs/promises.readFile, timers and timers/promises.setTimeout. Both bare and node: names work. |
| Installed dependencies | Scoped and plain packages, main/module fields, exact exports and import/require/default targets |
| `Bun.file(path)` | Promise-based text(), json() and exists() with synchronous underlying I/O |
| `Bun.escapeHTML` | Escape five HTML characters and preserve UTF-16 code units |
| `Bun.sleepSync`, `Bun.nanoseconds` | Millisecond sleep and elapsed monotonic time from engine setup |
| HTTP server | Bun.serve with a loopback listener, port selection, fetch handlers and stop() |
| HTTP client | Batched HTTP and HTTPS fetch, Response, Headers, UTF-8 text and JSON |
| Timers | `Bun.sleep`, `queueMicrotask`, timeouts and intervals with cancellation, callback arguments and ref/unref |
| `Bun.argv`, `process.argv` | Synthetic binary name, input path or [eval], then user arguments |
| `console.log`, `console.error` | Space-separated string conversion |
| `process.exitCode` | Integer exit codes from 0 to 255 |

## File I/O

`await Bun.write(path, data)` creates missing parent directories by default and returns the number of bytes written. Pass `{createPath: false}` to require an existing parent. Both the destination and the source can be `Bun.file(path)` objects. File handles also expose `name`, `size`, `bytes()`, `arrayBuffer()` and `write(data)`. Copies buffer the entire source before opening the destination.

The `node:fs` adapter supports `writeFileSync`, `appendFileSync` and the matching `node:fs/promises` functions. Use UTF-8 strings, ArrayBuffers or views, and flags `w`, `wx` or `a`. Without a text encoding, reads return a Uint8Array. Node Buffer methods, streams and file descriptors remain open. I/O runs synchronously under the promise wrappers. Ordinary writes can truncate existing files and are not atomic.

## HTTP

Run `bbun bench/fixtures/server.ts` and request the printed URL from another process. Use `port: 0` to select a free port. The default is 3000.

The [HTTP implementation](../engine/src/web.blood) serves IPv4 loopback connections serially. A fetch to the same interpreter’s listener can dispatch directly to its handler. External fetches use Blood’s HTTP client. Use this server for local development.

## Boundaries

Typed arrays and DataView share backing bytes, including across overlapping views. Each buffer can allocate up to 256 MiB. The runtime also bounds large array operations, regular expression matching and recursion.

Intl uses generated locale tables. Locale, collation and calendar coverage varies, especially outside the years covered by the bundled calendar data. Named time zones use system TZif files with a bundled fallback. Offsets beyond the recorded transitions can differ from future civil time rules.

The Test262 host runs agents cooperatively. Code that depends on parallel execution, weak-reference collection timing or particular job scheduling can behave differently on other engines.

The interpreter retains objects until process exit and limits call depth. Timers can wait behind synchronous work. Streaming, WebSockets and TLS listeners are unsupported.

TypeScript annotations are erased without type checking. Use explicit type-only imports. JSX requires a React binding. Source maps, tsconfig path mappings and full TypeScript syntax remain open.

## References

[Bun CLI options](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/cli/Arguments.rs) · [Bun runtime APIs](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/api/BunObject.rs) · [Blood skill](https://github.com/anomalyco/blood/blob/5f7f56eba52d90930fcaed14f8f69a223786e7f2/skills/blood/SKILL.md)
