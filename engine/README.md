# Portable Blood engine

The default source build runs each entry in a fresh interpreter without JavaScriptCore or Tree-sitter. Its lexer, parser, runtime values and evaluator are written in Blood.

## Build from source

Targets include Windows x64, macOS ARM64 and Linux x64. From the repository root with Blood 0.0.22 and a native linker, run

```sh
blood pkg fetch
blood test engine
blood build -o bbun
./bbun -p 'const prices: number[] = [18, 24]; prices.reduce((a, b) => a + b, 0)'
# 42
```

## Commands

On Windows use `blood build -o bbun.exe`. Run `bun test ./tests` from the repository root to exercise the built executable.

| Command | Behavior |
| --- | --- |
| `bbun -p '6 * 7'` | Print the final value |
| `bbun -e 'console.log("hello")'` | Run inline code |
| `bbun run example.ts hello` | Read a UTF-8 script with `Bun.argv[2]` set to `hello` |
| `bbun example.js` | Run a file directly |

The CLI also supports `build`, `test`, `install`, `add`, `update` and `remove`. See the [CLI reference](../docs/cli.md) and [package commands](../docs/packages.md).

## Coverage

- [Modules](src/modules.blood), [JSX](src/jsx.blood) and [bundles](src/bundle.blood) share the interpreter’s parser.
- [Timers](src/timers.blood), [HTTP](src/web.blood), [files and paths](src/host.blood) and [tests](src/testing.blood) run inside the interpreter.
- [Parser](src/parser.blood) handles nested template literals, computed keys, optional chains, destructuring, default parameters, numeric separators, bitwise operators and logical assignments.
- [Control flow](src/control.blood) covers loops, switch fallthrough, break, continue, catch bindings and finally. [Evaluation](src/eval.blood) handles closures, function and var hoisting, lexical initialization checks and per-iteration bindings.
- [Objects](src/objects.blood) support constructor functions, prototype lookup, class methods, static methods, getters, inheritance and super calls.
- [Collections](src/collections.blood) preserve Map and Set insertion order and object key identity. Arrays distinguish holes from undefined. [Strings](src/strings.blood) use UTF-16 positions for indexing and Unicode code points for iteration.

## Checking compatibility

Run `blood test engine` for native tests. After rebuilding, run `bun test tests/ecmascript.test.ts` to compare script output with Bun, execute the same cases as a bundle in both runtimes and check that selected syntax errors fail before execution.

See [ECMAScript coverage](../docs/runtime.md#ecmascript) and [known gaps](../docs/runtime.md#boundaries). The heap retains objects until script exit. Call depth is bounded. Use trusted, short-lived scripts.
