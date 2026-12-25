# Portable Blood engine

The portable interpreter is in development. It targets Windows x64, macOS ARM64 and Linux x64 or ARM64. The published [macOS release](../docs/getting-started.md) uses JavaScriptCore.

## Current work

The prototype uses a lexer, parser and evaluator written in Blood. It runs single scripts with functions, closures, arrays, objects, loops and simple TypeScript annotations. Work is underway on modules, JSX, timers, file and path APIs, tests and bundling.

## Available today

Use the [macOS build](../docs/development.md) for projects with dependencies. The [compatibility reference](../docs/runtime.md) and [benchmarks](../docs/benchmarks.md) cover that build.
