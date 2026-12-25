# CLI reference

These commands use the [macOS release](getting-started.md#install-bbun). Run `bbun --help` for the command list. For dependencies, see the [package manager](packages.md).

| Entry point | Supported behavior |
| --- | --- |
| `bbun run file.js arg` | Execute a module or script. The `run` keyword is optional. |
| `-e`, `--eval` | Evaluate JavaScript |
| `-p`, `--print` | Print the completion value using JavaScript string conversion |
| `bbun build entry` | Bundle one entry to stdout, `--outfile path` or `--outdir dir`. |
| `bbun test [paths...]` | Discover and run JS, TS, JSX and TSX suites. Each file uses a fresh JavaScript context. |

## Bundling

Run `bbun build bench/fixtures/esm.mjs --outdir dist` and then `bbun dist/esm.js`. Without an output flag the CLI prints the JavaScript to stdout. Output files use atomic replacement after resolution and validation. The builder checks for collisions with the entry and its dependencies.

The [Blood graph builder](../src/bundle.blood) discovers dependencies without executing modules. Since 0.6.6, simple static imports reuse the syntax tree used for transformation. Other modules, including JSX, dynamic imports, CommonJS calls and re-exports, use a second scan of the transformed code. It follows literal import, re-export, dynamic import and CommonJS require calls, including compatible npm dependencies. Import and require conditions can select different package targets. The generated script embeds transformed sources and JSON, caches modules and assigns the entry exports to `module.exports` when available. Built-ins such as `node:path` still require a compatible host. Module paths are virtual, relative to the entry directory. Runtime file reads and assets remain external.

Starting with 0.6.5, each build remembers successful local resolutions by normalized path and package resolutions by importing directory, request and import mode. Different requests that resolve to the same file share a single transformation. The map expires when the build finishes. Every build reads its inputs again.

The current output uses the Function constructor and needs a host that permits dynamic code. Use trusted inputs. Review the output before sharing, since literal requires in dead branches or shadowed functions may include files. Computed module requests, escaped module names, imported top-level await, tree shaking, minification, plugins, splitting and source maps remain open. The graph limit is 10,000 modules.

## Tests

Run `bbun test` in the project root for recursive discovery. Pass directories or explicit filenames to narrow the run. Discovered names end in `.test`, `.spec`, `_test` or `_spec` before a supported extension. The runner skips hidden entries, symlinks and node_modules during discovery. It processes files in sorted order, runs cases sequentially and returns failure if a suite fails.

Use `bbun test -t 'math integer adds' tests` or `--test-name-pattern=adds` to match a case-sensitive regular expression against the suite and case names joined with spaces. Unselected suites skip their hooks. Files still execute their top-level code to register tests. A run with no matching tests fails unless you pass `--pass-with-no-tests`.

The runner also supports `test.each`, `describe.each`, `test.if` and `test.skipIf`. For a working example, run `bbun test ./bench/fixtures/parameterized.ts -t "^lookup"`. Row titles can use `%#` for the zero-based index, `%s` or `%i` for positional fields and `$name` for a named field.

Await promise assertions such as `await expect(load()).resolves.toMatchObject({ready: true})` and `await expect(load()).rejects.toThrow(/missing/)`. Return the assertion promise from a test or await it to propagate failures. New matchers include `toContainEqual`, `toHaveProperty` with array or dotted paths, `toMatchObject` for nested plain objects, `toBeNaN`, `toBeCloseTo` and inclusive numeric comparisons.

Import `test`, `it`, `describe`, `expect`, `beforeAll`, `beforeEach`, `afterEach` and `afterAll` from `bun:test`. Async hooks and tests can await timers and fetch. Selection supports `test.only` per file, `test.skip`, `test.todo` and `describe.skip`. Matchers include `.not`, `toBe`, `toEqual` for arrays and plain objects, `toContain`, `toHaveLength`, `toMatch`, `toThrow`, truthiness, null, undefined, instance and numeric comparisons. Snapshots, mocks, test timeouts and concurrent tests remain open.
