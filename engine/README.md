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

- [Parser](src/parser.blood) handles comments, single and double quoted strings, decimal numbers, operator precedence, assignments, conditionals, while loops, three-part for loops, function declarations and arrow functions. Simple type names and array annotations are accepted on declarations and function parameters.
- [Evaluator](src/eval.blood) implements lexical bindings, closures, recursion, short-circuit evaluation, arrays, object fields and callback methods including map, filter and reduce.
- [Runtime](src/main.blood) provides console output, arguments, platform, architecture, exit status, selected Math functions, JSON.stringify, Bun.escapeHTML, Bun.sleepSync and Bun.nanoseconds.

This is an experimental JavaScript subset. Full TypeScript and ECMAScript support remain in development. Coercion, number formatting, declaration hoisting, automatic semicolon insertion and Unicode handling differ from ECMAScript in some cases. The heap retains objects until script exit. Call depth is bounded. Use trusted, short-lived scripts.
