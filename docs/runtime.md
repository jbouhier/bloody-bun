# Runtime coverage

bun-blood 0.1.0 targets macOS 15+ on Apple Silicon. Run trusted scripts only. Scripts can read files accessible to the current user. The runtime has no sandbox.

| Entry point | Supported behavior |
| --- | --- |
| `bun-blood run file.js arg` | Execute a classic script. The `run` keyword is optional. |
| `-e`, `--eval` | Evaluate JavaScript |
| `-p`, `--print` | Print the completion value using JavaScript string conversion |
| `test file.cjs` | One file. Use `require("bun:test")`, `test`, `expect`, `toBe`, `toContain`, `toThrow`. Runs sequentially. |
| `require` | Local relative or absolute paths, .js, .json, index.js, index.json. Per-process exports cache. |
| `Bun.file(path)` | Promise-based text(), json() and exists() with synchronous underlying I/O |
| `Bun.escapeHTML` | Escape five HTML characters and preserve UTF-16 code units |
| `Bun.sleepSync`, `Bun.nanoseconds` | Millisecond sleep and elapsed monotonic time from engine setup |
| `Bun.argv`, `process.argv` | Synthetic binary name, input path or [eval], then user arguments |
| `console.log`, `console.error` | Space-separated string conversion |
| `process.exitCode` | Integer exit codes from 0 to 255 |

## Boundaries

The entry script runs in global scope. Dependencies use a CommonJS function wrapper. Resolution skips package manifests, node_modules and symlink canonicalization. A failed module evaluation clears its cache entry. Imports, TypeScript, JSX and Node built-ins are pending.

JavaScriptCore drains microtasks. There is no server event loop, network stack, timer queue or general unhandled rejection reporter. The test command accepts immediately settling promises. File errors are generic and script sources must be UTF-8 without embedded NUL bytes.

The package manager, bundler, transpiler, watcher, full test runner and most Bun APIs remain open. Start with module resolution and ESM before targeting npm packages.

## Implementation

- [Blood CLI and injected JavaScript globals](../src/main.blood) parse arguments, serialize argv as JSON, register tests, handle errors and escape HTML.
- [Blood loader](../src/loader.blood) resolves local paths and reads files through std.sys.Fs. Tests use an in-memory file system.
- [Native bridge](../src/jsc.c) calls Apple's JavaScriptCore C API and connects callbacks, output and clocks. One global context runs per invocation. The bridge assumes one invocation per process.
- [Integration tests](../bench/cli.test.ts) execute the compiled binary. [Example tests](../bench/fixtures/check.cjs) run inside bun-blood.

## References

[Bun CLI options](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/cli/Arguments.rs) · [Bun runtime APIs](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/api/BunObject.rs) · [Blood skill](https://github.com/anomalyco/blood/blob/5f7f56eba52d90930fcaed14f8f69a223786e7f2/skills/blood/SKILL.md) · [JavaScriptCore](https://developer.apple.com/documentation/javascriptcore)

## Releases

GitHub Actions checks pull requests and pushes to main. To cut a release, align the package and CLI versions, commit and push, then push a matching tag such as `v0.1.0`. The workflow tests the tagged source on macOS, packages the unsigned arm64 executable and publishes a [GitHub release](https://github.com/jbouhier/bun-blood/releases/latest). Verify the downloaded archive with `shasum -a 256 -c SHA256SUMS.txt`.
