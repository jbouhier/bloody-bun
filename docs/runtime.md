# Runtime coverage

bloody-bun 0.6.9 targets macOS 15+ on Apple Silicon. Run trusted scripts only. Scripts can read files accessible to the current user. The runtime has no sandbox.

Build with `bash tools/build.sh` to match the release. The script builds the Blood executable and applies an ad hoc macOS signature with the JIT entitlement. Apple has not notarized this build. JavaScriptCore uses its small VM profile and an optimization warmup threshold of 100 for short CLI jobs. Override the threshold with `JSC_thresholdForOptimizeAfterWarmUp`. Web, module and timer globals initialize on first use. For long-running scripts, compare with `JSC_forceMiniVMMode=false bbun app.js`. The option is specific to the system JavaScriptCore version. macOS policies may restrict JIT execution.

| Entry point | Supported behavior |
| --- | --- |
| `bbun run file.js arg` | Execute a module or script. The `run` keyword is optional. |
| `-e`, `--eval` | Evaluate JavaScript |
| `-p`, `--print` | Print the completion value using JavaScript string conversion |
| `bbun build entry` | Bundle one entry to stdout, `--outfile path` or `--outdir dir`. |
| `bbun test [paths...]` | Discover and run JS, TS, JSX and TSX suites. Each file uses a fresh JavaScript context. |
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

## Bundling

Run `bbun build bench/fixtures/esm.mjs --outdir dist` and then `bbun dist/esm.js`. Without an output flag the CLI prints the JavaScript to stdout. Output files use atomic replacement after resolution and validation. The builder checks for collisions with the entry and its dependencies.

The [Blood graph builder](../src/bundle.blood) discovers dependencies without executing modules. Since 0.6.6, simple static imports reuse the syntax tree used for transformation. Other modules, including JSX, dynamic imports, CommonJS calls and re-exports, use a second scan of the transformed code. It follows literal import, re-export, dynamic import and CommonJS require calls, including compatible npm dependencies. Import and require conditions can select different package targets. The generated script embeds transformed sources and JSON, caches modules and assigns the entry exports to `module.exports` when available. Built-ins such as `node:path` still require a compatible host. Module paths are virtual, relative to the entry directory. Runtime file reads and assets remain external.

Starting with 0.6.5, each build remembers successful local resolutions by normalized path and package resolutions by importing directory, request and import mode. Different requests that resolve to the same file share a single transformation. The map expires when the build finishes. Every build reads its inputs again.

The current output uses the Function constructor and needs a host that permits dynamic code. Use trusted inputs. Review the output before sharing, since literal requires in dead branches or shadowed functions may include files. Computed module requests, escaped module names, imported top-level await, tree shaking, minification, plugins, splitting and source maps remain open. The graph limit is 10,000 modules.

## File I/O

`await Bun.write(path, data)` creates missing parent directories by default and returns the number of bytes written. Pass `{createPath: false}` to require an existing parent. Both the destination and the source can be `Bun.file(path)` objects. File handles also expose `name`, `size`, `bytes()`, `arrayBuffer()` and `write(data)`. Copies buffer the entire source before opening the destination.

The `node:fs` adapter supports `writeFileSync`, `appendFileSync` and the matching `node:fs/promises` functions. Use UTF-8 strings, ArrayBuffers or views, and flags `w`, `wx` or `a`. Without a text encoding, reads return a Uint8Array. Node Buffer methods, streams and file descriptors remain open. I/O runs synchronously under the promise wrappers. Ordinary writes can truncate existing files and are not atomic.

## Tests

Run `bbun test` in the project root for recursive discovery. Pass directories or explicit filenames to narrow the run. Discovered names end in `.test`, `.spec`, `_test` or `_spec` before a supported extension. The runner skips hidden entries, symlinks and node_modules during discovery. It processes files in sorted order, runs cases sequentially and returns failure if a suite fails.

Use `bbun test -t 'math integer adds' tests` or `--test-name-pattern=adds` to match a case-sensitive regular expression against the suite and case names joined with spaces. Unselected suites skip their hooks. Files still execute their top-level code to register tests. A run with no matching tests fails unless you pass `--pass-with-no-tests`.

The runner also supports `test.each`, `describe.each`, `test.if` and `test.skipIf`. For a working example, run `bbun test ./bench/fixtures/parameterized.ts -t "^lookup"`. Row titles can use `%#` for the zero-based index, `%s` or `%i` for positional fields and `$name` for a named field.

Await promise assertions such as `await expect(load()).resolves.toMatchObject({ready: true})` and `await expect(load()).rejects.toThrow(/missing/)`. Return the assertion promise from a test or await it to propagate failures. New matchers include `toContainEqual`, `toHaveProperty` with array or dotted paths, `toMatchObject` for nested plain objects, `toBeNaN`, `toBeCloseTo` and inclusive numeric comparisons.

Import `test`, `it`, `describe`, `expect`, `beforeAll`, `beforeEach`, `afterEach` and `afterAll` from `bun:test`. Async hooks and tests can await timers and fetch. Selection supports `test.only` per file, `test.skip`, `test.todo` and `describe.skip`. Matchers include `.not`, `toBe`, `toEqual` for arrays and plain objects, `toContain`, `toHaveLength`, `toMatch`, `toThrow`, truthiness, null, undefined, instance and numeric comparisons. Snapshots, mocks, test timeouts and concurrent tests remain open.

## HTTP

Run `bbun bench/fixtures/server.ts` and request the printed URL from another process. The fixture serves one JSON response and stops. Use `port: 0` for a free port or omit the port for 3000. Only IPv4 loopback is available. `server.url` is a string. `server.stop()` closes the listener and lets active handlers reply. `server.stop(true)` closes active sockets immediately.

The [Blood parser and serializer](../src/server.blood) handle one HTTP/1.x request per connection. The [socket adapter](../native/src/server.c) shares the timer and fetch loop. The server allows 64 simultaneous clients, a 30-second connection lifetime, 1 MiB UTF-8 request bodies and 16 MiB serialized responses. Chunked requests, TLS listeners, WebSockets, streaming and keep-alive remain open. Use it for local development.

## Boundaries

Files run in strict function wrappers. Tree-sitter parses UTF-8 source, Blood rewrites module declarations and erases supported TypeScript nodes, then JavaScriptCore evaluates the result. Imported bindings read through getters. Modules are cached by path. Cycles, ambiguous star exports, destructured exports, some default exports, generated identifier collisions and full ESM linking semantics remain incomplete. Top-level await works in the entry file only. The resolver searches node_modules from the importing directory up to the filesystem root for absolute paths or the working directory for relative paths. Conditional exports support one level. Wildcards, package self-references, symlink canonicalization and most Node built-ins remain open. The environment proxy supports direct property access. Enumeration only includes local overrides.

From 0.6.4, successful module resolutions are cached by importing file, request string and import or require mode. Repeated calls read current exports from the module record. Failed loads can be retried. Restart the process after changing files or package exports. There is no cache invalidation API. Each unique successful request retains a mapping until the context exits.

Try the [TSX fixture](../bench/fixtures/view-test.tsx) with `bbun bench/fixtures/view-test.tsx`. The classic transform uses the TSX grammar, handles common named entities and limits JSX nesting to 128 levels. JSX pragmas, full HTML entity decoding and automatic runtime imports remain open.

TypeScript support is transpile-only. Type checking, enums, parameter properties, namespaces, automatic JSX runtime, source maps and tsconfig path mappings remain open. Use explicit type-only imports for erased declarations. Syntax errors can surface in the transformed source.

The event loop drains timers and JavaScriptCore promise jobs, including in tests. General unhandled rejection reporting remains open. Fetch uses macOS libcurl with a 60-second timeout, a 16 MiB text limit per response and a 64 KiB header limit. Redirects are returned directly. Binary bodies, embedded NULs, streaming and cancellation remain open. File errors are generic and script sources must be UTF-8 without embedded NUL bytes.

The watcher, full test runner and most Bun APIs remain open.

## Package manager

Run commands in the folder containing package.json. Use the v0.3.0 release or newer. The project uses the public npm registry by default.

| Command | Behavior |
| --- | --- |
| `bbun install` | Restore dependencies and devDependencies. Reuse locked versions whose requested ranges match. |
| `bbun add foo bar@1.2.3` | Resolve foo using the latest tag, save a caret range and pin bar. Creates a manifest when missing. |
| `bbun add -D @scope/tool` | Add a development dependency. |
| `bbun update [name ...]` | Refresh all versions or named direct dependencies within the declared ranges. Exact versions stay pinned. |
| `bbun remove foo bar` | Edit the manifest and prune unreachable packages. |

Commit package.json and bbun.lock. The lock records requested ranges, resolved versions, dependencies, URLs and SHA-512 integrity. Changing the registry requires resolving fresh pins. Set BBUN_REGISTRY to an HTTPS origin without a trailing slash. Blood handles HTTP for loopback registries. HTTPS registries, including public npm, use the system libcurl. Both paths check the same SHA-512 digest before unpacking.

Each command builds a new tree in .bbun-stage. Verified archives are cached under ~/Library/Caches/bbun. On success the CLI replaces the managed node_modules tree, including any manual changes inside it. It moves an existing unmanaged tree into .bbun-backup-* and prints the backup location. On an interrupted install inspect .bbun-stage before recovery. An active project lock prevents simultaneous installs.

The resolver supports registry tags, exact versions, common caret, tilde and wildcard ranges, comparator lists and unions. It hoists packages and nests conflicting versions. Its semantics differ from npm on some ranges and cycles. Lifecycle scripts stay disabled. Peer and optional dependency resolution, git and local dependencies, workspaces, package binary links, private registry credentials and npm aliases are outside this release.

Archives must use SHA-512, originate from the configured registry and contain ordinary files under one root. Downloads are capped at 64 MiB and unpacked contents at 256 MiB per archive.

## Implementation

- [Blood CLI and injected JavaScript globals](../src/main.blood) parse arguments, serialize argv as JSON, register tests, handle errors and escape HTML.
- [Module transforms](../src/modules.blood) and [type erasure](../src/typescript.blood) consume a preorder syntax tree from the [parser adapter](../src/parser.c). Install grammar sources with `cd native && bun install --ignore-scripts --frozen-lockfile` before building.
- [Install graph](../src/install.blood), [version selection](../src/npm.blood) and [native archive handling](../src/registry.c) use the Blood semver and HTTP libraries, macOS libcurl, CommonCrypto and libarchive.
- [Package resolver](../src/packages.blood) reads package.json through Blood’s JSON cursor. It loads dependencies already present on disk.
- [Blood loader](../src/loader.blood) resolves local paths and reads files through std.sys.Fs. Tests use an in-memory file system.
- [Native bridge](../native/src/jsc.c) calls Apple's JavaScriptCore C API and connects callbacks, output and clocks. One global context runs per invocation. The bridge assumes one invocation per process.
- [Integration tests](../tests/cli.test.ts) execute the compiled binary. [Example tests](../bench/fixtures/check.cjs) run inside bbun.

## References

[Bun CLI options](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/cli/Arguments.rs) · [Bun runtime APIs](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/api/BunObject.rs) · [Blood skill](https://github.com/anomalyco/blood/blob/5f7f56eba52d90930fcaed14f8f69a223786e7f2/skills/blood/SKILL.md) · [JavaScriptCore](https://developer.apple.com/documentation/javascriptcore)

## Releases

GitHub Actions checks pull requests and pushes to main. To cut a release, align the package and CLI versions, commit and push, then push a matching tag such as `v0.3.0`. The workflow tests the tagged source on macOS, packages the ad hoc signed arm64 executable and publishes a [GitHub release](https://github.com/jbouhier/bloody-bun/releases/latest). Verify the downloaded archive with `shasum -a 256 -c SHA256SUMS.txt`.

## Staging and durability

Package commands create private staging files exclusively and check writes and closes before publishing. The default flushes the edited package.json with a macOS storage barrier. The lockfile and ownership marker use buffered writes. An unchanged lockfile stays in place. A sudden power loss can lose recent buffered data. Set `BBUN_SYNC=stable` to request full device flushes for each staged manifest, lockfile and ownership marker. This costs more and does not guarantee atomic recovery of the whole project after power loss.
