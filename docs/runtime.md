# Runtime coverage

bun-blood 0.2.0 targets macOS 15+ on Apple Silicon. Run trusted scripts only. Scripts can read files accessible to the current user. The runtime has no sandbox.

| Entry point | Supported behavior |
| --- | --- |
| `bun-blood run file.js arg` | Execute a module or script. The `run` keyword is optional. |
| `-e`, `--eval` | Evaluate JavaScript |
| `-p`, `--print` | Print the completion value using JavaScript string conversion |
| `test file.cjs` | One JS or TS file. Use `require("bun:test")`, `test`, `expect`, `toBe`, `toContain`, `toThrow`. Runs sequentially. |
| `import` and `export` | Local default, named, namespace and side-effect imports, re-exports, dynamic import, entry-level await and import.meta.main/path |
| TypeScript | .ts, .mts and .cts files with erasable syntax, including interfaces, generic arguments, annotations, type-only imports, as and satisfies |
| `require` | Local relative or absolute paths with JS, TS and JSON extension lookup. Per-process exports cache. |
| Installed dependencies | Scoped and plain packages, main/module fields, exact exports and import/require/default targets |
| `Bun.file(path)` | Promise-based text(), json() and exists() with synchronous underlying I/O |
| `Bun.escapeHTML` | Escape five HTML characters and preserve UTF-16 code units |
| `Bun.sleepSync`, `Bun.nanoseconds` | Millisecond sleep and elapsed monotonic time from engine setup |
| `Bun.argv`, `process.argv` | Synthetic binary name, input path or [eval], then user arguments |
| `console.log`, `console.error` | Space-separated string conversion |
| `process.exitCode` | Integer exit codes from 0 to 255 |

## Boundaries

Files run in strict function wrappers. Tree-sitter parses UTF-8 source, Blood rewrites module declarations and erases supported TypeScript nodes, then JavaScriptCore evaluates the result. Imported bindings read through getters. Modules are cached by path. Cycles, ambiguous star exports, destructured exports, some default exports, generated identifier collisions and full ESM linking semantics remain incomplete. Top-level await works in the entry file only. The resolver searches node_modules from the importing directory up to the filesystem root for absolute paths or the working directory for relative paths. Conditional exports support one level. Wildcards, package self-references, symlink canonicalization and Node built-ins remain open.

TypeScript support is transpile-only. Type checking, enums, parameter properties, namespaces, JSX, source maps and tsconfig path mappings remain open. Use explicit type-only imports for erased declarations. Syntax errors can surface in the transformed source.

JavaScriptCore drains microtasks. There is no server event loop, network stack, timer queue or general unhandled rejection reporter. The test command accepts immediately settling promises. File errors are generic and script sources must be UTF-8 without embedded NUL bytes.

The package manager, bundler, JSX transpiler, watcher, full test runner and most Bun APIs remain open.

## Implementation

- [Blood CLI and injected JavaScript globals](../src/main.blood) parse arguments, serialize argv as JSON, register tests, handle errors and escape HTML.
- [Module transforms](../src/modules.blood) and [type erasure](../src/typescript.blood) consume a preorder syntax tree from the [parser adapter](../src/parser.c). Install grammar sources with `cd native && bun install --ignore-scripts --frozen-lockfile` before building.
- [Package resolver](../src/packages.blood) reads package.json through Blood’s JSON cursor. It loads dependencies already present on disk.
- [Blood loader](../src/loader.blood) resolves local paths and reads files through std.sys.Fs. Tests use an in-memory file system.
- [Native bridge](../src/jsc.c) calls Apple's JavaScriptCore C API and connects callbacks, output and clocks. One global context runs per invocation. The bridge assumes one invocation per process.
- [Integration tests](../bench/cli.test.ts) execute the compiled binary. [Example tests](../bench/fixtures/check.cjs) run inside bun-blood.

## References

[Bun CLI options](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/cli/Arguments.rs) · [Bun runtime APIs](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/api/BunObject.rs) · [Blood skill](https://github.com/anomalyco/blood/blob/5f7f56eba52d90930fcaed14f8f69a223786e7f2/skills/blood/SKILL.md) · [JavaScriptCore](https://developer.apple.com/documentation/javascriptcore)

## Releases

GitHub Actions checks pull requests and pushes to main. To cut a release, align the package and CLI versions, commit and push, then push a matching tag such as `v0.2.0`. The workflow tests the tagged source on macOS, packages the unsigned arm64 executable and publishes a [GitHub release](https://github.com/jbouhier/bun-blood/releases/latest). Verify the downloaded archive with `shasum -a 256 -c SHA256SUMS.txt`.
