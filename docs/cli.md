# CLI reference

Build the [Blood engine](../bbun/README.md) from source. Run `bbun --help` for the command list. For dependencies, see the [package manager](packages.md).

| Entry point | Supported behavior |
| --- | --- |
| `bbun run file.js arg` | Execute a module or script. The `run` keyword is optional. |
| `-e`, `--eval` | Evaluate JavaScript |
| `-p`, `--print` | Print the completion value using JavaScript string conversion |
| `bbun build entry` | Bundle one entry to stdout, `--outfile path` or `--outdir dir`. |
| `bbun test [paths...]` | Discover and run JS, TS, JSX and TSX suites. Each file uses a fresh JavaScript context. |
| `bbun doctor --json` | Print the build revision, version, target, compiler and provider names. |

The doctor command reads embedded metadata. Its output excludes environment variables, paths, hostnames and project configuration. A source build can report `unknown` outside a Git checkout or a revision ending in `-dirty` for local changes.

## Project configuration

`bbun` looks for `bunfig.toml` in the working directory. To select another file, use `bbun --config ./dev.toml run app.ts` or `bbun --config=./dev.toml test`.

```toml
preload = ["./setup.ts"]

[test]
root = "./tests"
preload = "./tests/setup.ts"

[install]
registry = "https://registry.npmjs.org"
```

Scripts and eval commands load the top-level preload modules in order. Tests use `test.preload` in each file’s fresh runtime. Both settings accept a path or an array of paths relative to the config file. Preload modules execute code with the same permissions as the entry file.

Explicit test paths override `test.root`. The `BBUN_REGISTRY` environment variable overrides `install.registry`. These four keys are supported. Other settings are ignored and global config files are skipped.

## Watch mode

Run `bbun --watch src/app.ts arg` or `bbun test --watch tests -t login`. Each run gets a fresh runtime and keeps the original arguments and test filters. Press Ctrl+C to stop.

The watcher scans the script’s parent directory or the selected test directories recursively. Passing a test file watches its parent directory. JS, TS, JSX, TSX, MJS, CJS, MTS, CTS, JSON, TOML, YAML and YML changes trigger a rerun. The watcher ignores `node_modules`, `.git`, `.blood` and `.bbun-stage`.

On each change, the watcher stops the current process before starting a fresh one. This restarts persistent `Bun.serve` servers and intervals. In-flight requests can be interrupted. Use a fixed port to keep the same URL across restarts. If the script fails, the watcher waits for the next edit. Changes outside the watched directories require a manual rerun.

## Bundling

Run `bbun build bench/fixtures/esm.mjs --outdir dist` and then `bbun dist/esm.js`. Without an output flag the CLI prints the JavaScript to stdout. Output files use atomic replacement after resolution and validation. The builder checks for collisions with the entry and its dependencies.

The [Blood graph builder](../bbun/src/bundle.blood) parses dependencies without executing them. It emits JavaScript module factories and a cache shared across imports. Literal requests can resolve different package targets for import and require. File reads and other assets remain external.

The builder preserves async functions, top-level await and static import dependencies. An ordinary CommonJS default import receives `module.exports`, even when the exported object contains a field named `default`. Transpilers can mark a separate default export with `__esModule`. Explicit exports take precedence over wildcard exports.

The native runtime and builder share extension selection. Import and require have separate priorities, which also depend on whether the file lives inside `node_modules`. Each VM retains the first successful path for a request from a given module. A fresh process, including a watch restart, resolves it again.

Review the output before sharing. Literal requests inside dead branches can include files. Computed module requests, tree shaking, minification, plugins, splitting and source maps remain open. The graph limit is 10,000 modules.

## Tests

Run `bbun test` in the project root for recursive discovery. Pass directories or explicit filenames to narrow the run. Discovered names end in `.test`, `.spec`, `_test` or `_spec` before a supported extension. The runner skips hidden entries, symlinks and node_modules during discovery. It processes files in sorted order, runs cases sequentially and returns failure if a suite fails.

Use `bbun test -t 'math integer adds' tests` or `--test-name-pattern=adds` to match a case-sensitive regular expression against the suite and case names joined with spaces. Unselected suites skip their hooks. Files still execute their top-level code to register tests. A run with no matching tests fails unless you pass `--pass-with-no-tests`.

The runner also supports `test.each`, `describe.each`, `test.if` and `test.skipIf`. For a working example, run `bbun test ./bench/fixtures/parameterized.ts -t "^lookup"`. Row titles can use `%#` for the zero-based index, `%s` or `%i` for positional fields and `$name` for a named field.

Failed positive `toBe`, `toEqual` and `toMatchObject` assertions print a unified diff when the rendered values differ and total at most 16 KiB. Lines starting with `-` show the expected value. Lines starting with `+` show the received value.

Await promise assertions such as `await expect(load()).resolves.toMatchObject({ready: true})` and `await expect(load()).rejects.toThrow(/missing/)`. Return the assertion promise from a test or await it to propagate failures. New matchers include `toContainEqual`, `toHaveProperty` with array or dotted paths, `toMatchObject` for nested plain objects, `toBeNaN`, `toBeCloseTo` and inclusive numeric comparisons.

Import `test`, `it`, `describe`, `expect`, `beforeAll`, `beforeEach`, `afterEach` and `afterAll` from `bun:test`. Async hooks and tests can await timers and fetch. Selection supports `test.only` per file, `test.skip`, `test.todo` and `describe.skip`. Matchers include `.not`, `toBe`, `toEqual` for arrays and plain objects, `toContain`, `toMatch`, `toThrow`, `toBeUndefined` and selected numeric comparisons. Snapshots, general-purpose mocks and concurrent tests remain open.

### Deadlines and resource checks

Tests and hooks default to 5,000 ms each. Set the default with `bbun test --timeout 2000`. A test can override it using a third argument such as `250` or `{timeout: 250}`. The runner checks elapsed time during interpreted loops and caps timer and I/O waits. A failed case runs its teardown before the next case.

Use `bbun test --file-timeout 30000` to isolate each file in a child process. This wall-clock limit includes setup and all cases. The parent can terminate a stuck file even during native work. It then moves to the next file.

`bbun test --check-resources` fails a case if a new timer remains open after teardown or if queued jobs, active I/O or unread fetch bodies increase. It excludes idle pooled connections and takes the baseline after `beforeAll`. It tracks individual timer handles. For other resources, replacing an existing resource with one of the same kind can escape detection.

### Deterministic timers

```ts
import { expect, jest, test } from "bun:test"

test("debounce", () => {
  jest.useFakeTimers({ now: 100 })
  try {
    let calls = 0
    setTimeout(() => calls++, 10)
    jest.advanceTimersByTime(9)
    expect(calls).toBe(0)
    jest.advanceTimersByTime(1)
    expect(calls).toBe(1)
    expect(Date.now()).toBe(110)
  } finally {
    jest.useRealTimers()
  }
})
```

The same timer methods are available through `vi`. The runner supports `now`, numeric `setSystemTime`, `getTimerCount`, `clearAllTimers` and `runAllTimers` with a 100,000-callback limit per advance. Virtual time controls JS timeouts, intervals and Date. Network operations, Bun.sleep, microtasks and runner deadlines retain their usual scheduling.
