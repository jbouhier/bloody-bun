# Portable Blood engine

The default source build runs each entry in a fresh interpreter without JavaScriptCore or Tree-sitter. Its lexer, parser, runtime values and evaluator are written in Blood.

## Build from source

The engine targets Windows x64, Linux x64, and macOS ARM64. Follow the [platform setup guide](../docs/getting-started.md#install-bbun) for PowerShell and shell commands. On Linux and macOS, run the following from the repository root with Blood 0.0.28, Python 3 and a native linker.

```sh
blood pkg fetch
python3 tools/prepare-build.py
blood test bbun
mkdir -p build/bin
blood build -o build/bin/bbun
./build/bin/bbun -p 'const prices: number[] = [18, 24]; prices.reduce((a, b) => a + b, 0)'
# 42
```

## Commands

Run `blood test` from the `tests` directory to exercise the built executable on any supported platform.

| Command | Behavior |
| --- | --- |
| `bbun -p '6 * 7'` | Print the final value |
| `bbun -e 'console.log("hello")'` | Run inline code |
| `bbun run example.ts hello` | Read a UTF-8 script with `Bun.argv[2]` set to `hello` |
| `bbun example.js` | Run a file directly |

The CLI also supports `build`, `test`, `install`, `ci`, `add`, `update`, `remove` and `doctor --json`. See the [CLI reference](../docs/cli.md) and [package commands](../docs/packages.md).

## Coverage

- [Modules](src/modules.blood), [JSX](src/jsx.blood) and [bundles](src/bundle.blood) share the interpreter’s parser.
- [Timers](src/timers.blood), [HTTP](src/web.blood), [files and paths](src/host.blood) and [tests](src/testing.blood) run inside the interpreter.
- [Parser](src/parser.blood) handles nested template literals, computed keys, optional chains, destructuring, default parameters, numeric separators, bitwise operators and logical assignments.
- [Control flow](src/control.blood) covers loops, switch fallthrough, break, continue, catch bindings and finally. [Evaluation](src/eval.blood) handles closures, function and var hoisting, lexical initialization checks and per-iteration bindings.
- [Objects](src/objects.blood) support constructor functions, prototype lookup, class methods, static methods, getters, inheritance and super calls.
- [Collections](src/collections.blood) preserve Map and Set insertion order and object key identity. Arrays distinguish holes from undefined. [Strings](src/strings.blood) use UTF-16 positions for indexing and Unicode code points for iteration.

## Checking compatibility

Run `blood test bbun` for native tests. After rebuilding, run `(cd tests && blood test -k ecmascript:)` to compare script output with Bun, execute the same cases as a bundle in both runtimes and check that selected syntax errors fail before execution.

See [ECMAScript coverage](../docs/runtime.md#ecmascript) and [known gaps](../docs/runtime.md#boundaries). The collector runs between server events, loop iterations and queued jobs. Some native resources remain pinned. Call depth is bounded. Use trusted, short-lived scripts.

## Test262

The Blood 0.0.28 candidate passed all 103,970 scenarios in 54,111 files locally on macOS ARM64. The [earlier baseline at 24d829b](https://github.com/notacatco/bloody-bun/actions/runs/52640805083) passed the same suite on macOS ARM64, Linux x64 and Windows x64 with Blood 0.0.22. See the [coverage breakdown and limits](../docs/runtime.md#ecmascript). The commands below reproduce the local run with no cached results.

Use a trusted checkout of the [TC39 suite](https://github.com/tc39/test262). The runner executes tests with the same file and network access as other scripts. Run from the repository root after building the executable.

```sh
git clone https://github.com/tc39/test262.git .blood/test262
git -C .blood/test262 checkout 3bdf15a6e251c469fea90cc613486b84272785a7
(cd tests && blood build -o ../build/bin/test262)
JOBS=3 TIMEOUT=600000 ./build/bin/test262
REPORT=build/reports/iterators.jsonl ./build/bin/test262 built-ins/Iterator/ language/expressions/yield/
./build/bin/test262 --report build/reports/test262-results.jsonl > build/reports/test262-summary.md
```

Only one Test262 run can use a checkout at a time. A second run exits with code 2 and leaves reports untouched.

[The runner](../tests/src/test262.blood) reads Test262 metadata and starts a fresh Blood process per scenario. [The host](src/conformance.blood) parses the test, executes the harness and runs the script or module. Strict and sloppy scenarios are counted separately. Parse negatives skip execution. Async tests require the harness completion signal. A failing scenario makes the runner exit with status 1.

| Variable | Default | Purpose |
| --- | --- | --- |
| `TEST262` | `.blood/test262` | Suite checkout |
| `BBUN` | `./build/bin/bbun` or `./build/bin/bbun.exe` | Binary under test |
| `REPORT` | `build/reports/test262-results.jsonl` | One JSON record per scenario, replaced on each run |
| `JOBS` | 3 | Maximum of three workers. Set to 1 or 2 for lower CPU use. |
| `TIMEOUT` | 120000 | Milliseconds per scenario |
| `RESUME` | Unset | Read completed scenarios from an interrupted run with the same executable and checkout |

For an interrupted run, keep the original report and write to a new path. The runner retries timeouts and host failures, ignores a partial final record, and counts previously completed scenarios in the new report.

```sh
RESUME=build/reports/test262-results.jsonl REPORT=build/reports/resumed.jsonl ./build/bin/test262
```

The [report tool](../tests/src/report.blood) groups results by area and failure category. Supply an earlier JSONL file as a second argument to compare scenarios by path and mode. Added and removed scenarios are counted separately. Use the same suite revision, binary build settings, job count and timeout for comparisons.

Reports include the file, mode, status and diagnostic. Counts include staging and Intl tests. Interpret results as regression data. A parser that rejects valid constructs can pass a negative syntax test for the wrong reason. Module resolution errors are not classified separately. The host provides `$262.global` but lacks independent realms, agents and buffer detachment. Timeouts can reflect machine load or slow loops.
