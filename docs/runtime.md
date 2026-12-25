# Compatibility

This page covers the macOS compatibility build. See [the portable Blood engine](../engine/README.md) for work in progress.

bloody-bun 0.6.9 targets macOS 15+ on Apple Silicon. Run trusted scripts only. Scripts can read files accessible to the current user. The runtime has no sandbox.

See the [CLI](cli.md) for running files, bundling and tests. Use the [package manager](packages.md) to install dependencies.

## Runtime APIs

| Feature | Supported behavior |
| --- | --- |
| `import` and `export` | Local default, named, namespace and side-effect imports, re-exports, dynamic import, entry-level await and import.meta.main/path/dir/file/dirname/filename/url |
| JSX and TSX | Classic React.createElement and React.Fragment lowering, component members, spread props, text, nested expressions and comments. Bring a React binding in every JSX module. |
| TypeScript | .ts, .mts and .cts files with erasable syntax, including interfaces, generic arguments, annotations, type-only imports, as and satisfies |
| `require` | Local relative or absolute paths with JS, TS and JSON extension lookup. Per-context module and resolution caches. |
| Node built-ins | POSIX path and path/posix, process.cwd(), process.env property reads and local overrides, fs.existsSync, UTF-8 fs.readFileSync and fs/promises.readFile, timers and timers/promises.setTimeout. Both bare and node: names work. |
| Installed dependencies | Scoped and plain packages, main/module fields, exact exports and import/require/default targets |
| `Bun.file(path)` | Promise-based text(), json() and exists() with synchronous underlying I/O |
| `Bun.escapeHTML` | Escape five HTML characters and preserve UTF-16 code units |
| `Bun.sleepSync`, `Bun.nanoseconds` | Millisecond sleep and elapsed monotonic time from engine setup |
| HTTP server | Bun.serve with port, hostname, asynchronous fetch handlers and stop() |
| HTTP client | Concurrent HTTP and HTTPS fetch, Request, Response, Headers, UTF-8 text and JSON |
| Timers | `Bun.sleep`, `queueMicrotask`, timeouts and intervals with cancellation, callback arguments and ref/unref |
| `Bun.argv`, `process.argv` | Synthetic binary name, input path or [eval], then user arguments |
| `console.log`, `console.error` | Space-separated string conversion |
| `process.exitCode` | Integer exit codes from 0 to 255 |

## File I/O

`await Bun.write(path, data)` creates missing parent directories by default and returns the number of bytes written. Pass `{createPath: false}` to require an existing parent. Both the destination and the source can be `Bun.file(path)` objects. File handles also expose `name`, `size`, `bytes()`, `arrayBuffer()` and `write(data)`. Copies buffer the entire source before opening the destination.

The `node:fs` adapter supports `writeFileSync`, `appendFileSync` and the matching `node:fs/promises` functions. Use UTF-8 strings, ArrayBuffers or views, and flags `w`, `wx` or `a`. Without a text encoding, reads return a Uint8Array. Node Buffer methods, streams and file descriptors remain open. I/O runs synchronously under the promise wrappers. Ordinary writes can truncate existing files and are not atomic.

## HTTP

Run `bbun bench/fixtures/server.ts` and request the printed URL from another process. The fixture serves one JSON response and stops. Use `port: 0` for a free port or omit the port for 3000. Only IPv4 loopback is available. `server.url` is a string. `server.stop()` closes the listener and lets active handlers reply. `server.stop(true)` closes active sockets immediately.

The [Blood parser and serializer](../src/server.blood) handle one HTTP/1.x request per connection. The [socket adapter](../src/server.c) shares the timer and fetch loop. The server allows 64 simultaneous clients, a 30-second connection lifetime, 1 MiB UTF-8 request bodies and 16 MiB serialized responses. Chunked requests, TLS listeners, WebSockets, streaming and keep-alive remain open. Use it for local development.

## Boundaries

Files run in strict function wrappers. Tree-sitter parses UTF-8 source, Blood rewrites module declarations and erases supported TypeScript nodes, then JavaScriptCore evaluates the result. Imported bindings read through getters. Modules are cached by path. Cycles, ambiguous star exports, destructured exports, some default exports, generated identifier collisions and full ESM linking semantics remain incomplete. Top-level await works in the entry file only. The resolver searches node_modules from the importing directory up to the filesystem root for absolute paths or the working directory for relative paths. Conditional exports support one level. Wildcards, package self-references, symlink canonicalization and most Node built-ins remain open. The environment proxy supports direct property access. Enumeration only includes local overrides.

From 0.6.4, successful module resolutions are cached by importing file, request string and import or require mode. Repeated calls read current exports from the module record. Failed loads can be retried. Restart the process after changing files or package exports. There is no cache invalidation API. Each unique successful request retains a mapping until the context exits.

Try the [TSX fixture](../bench/fixtures/view-test.tsx) with `bbun bench/fixtures/view-test.tsx`. The classic transform uses the TSX grammar, handles common named entities and limits JSX nesting to 128 levels. JSX pragmas, full HTML entity decoding and automatic runtime imports remain open.

TypeScript support is transpile-only. Type checking, enums, parameter properties, namespaces, automatic JSX runtime, source maps and tsconfig path mappings remain open. Use explicit type-only imports for erased declarations. Syntax errors can surface in the transformed source.

The event loop drains timers and JavaScriptCore promise jobs, including in tests. General unhandled rejection reporting remains open. Fetch uses macOS libcurl with a 60-second timeout, a 16 MiB text limit per response and a 64 KiB header limit. Redirects are returned directly. Binary bodies, embedded NULs, streaming and cancellation remain open. File errors are generic and script sources must be UTF-8 without embedded NUL bytes.

The watcher, full test runner and most Bun APIs remain open.

## JavaScriptCore settings

JavaScriptCore uses its small VM profile and an optimization warmup threshold of 100 for short CLI jobs. Override the threshold with `JSC_thresholdForOptimizeAfterWarmUp`. Web, module and timer globals initialize on first use. For long-running scripts, compare with `JSC_forceMiniVMMode=false bbun app.js`. The option is specific to the system JavaScriptCore version. macOS policies may restrict JIT execution.

## References

[Bun CLI options](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/cli/Arguments.rs) · [Bun runtime APIs](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/api/BunObject.rs) · [Blood skill](https://github.com/anomalyco/blood/blob/5f7f56eba52d90930fcaed14f8f69a223786e7f2/skills/blood/SKILL.md) · [JavaScriptCore](https://developer.apple.com/documentation/javascriptcore)
