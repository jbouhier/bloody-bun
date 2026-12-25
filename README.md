<div align="center">
  <a href="https://jbouhier.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Docs](https://jbouhier.github.io/bloody-bun/docs/) · [Playground](https://jbouhier.github.io/bloody-bun/play/) · [Benchmarks](https://jbouhier.github.io/bloody-bun/results/) · [Releases](https://github.com/jbouhier/bloody-bun/releases/latest)
</div>

Bloody Bun (`bbun`) is an experimental [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/). The interpreter, package manager, test runner and bundler are written in Blood. Build from source on Windows x64, macOS ARM64 or Linux x64. The published 0.6.9 benchmark below measures the earlier JavaScriptCore release.

<!-- startup -->
**6.53 ms to start** with bbun 0.6.9 vs 8.02 ms with Bun 1.5.0. Median of [100 runs on an Apple M3 Pro](https://jbouhier.github.io/bloody-bun/results/methodology/).
<!-- /startup -->

## Install the macOS release

For **macOS 15+ on Apple Silicon**. The installer puts `bbun` in `~/.local/bin`.

```sh
curl -fsSL https://jbouhier.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
bbun -p 'const prices = [18, 24]; prices.reduce((a, b) => a + b, 0)'
# 42
```

Use trusted scripts. TypeScript runs without type checking. See [compatibility](https://jbouhier.github.io/bloody-bun/docs/compatibility/) and the [agent skill](skills/bbun/SKILL.md).

## Build from source

The [Blood engine](engine/README.md) runs a subset of JS, TS and JSX, including modules, timers, file I/O and HTTP. Native CI runs the same integration suite on all three platforms.

**ECMAScript progress.** The source build matches Bun on [22 examples](tests/ecmascript.test.ts) run directly and together in a bundle. They cover classes, closures, destructuring, optional chaining, sparse arrays and more. See [coverage and known gaps](docs/runtime.md#ecmascript).

From a checkout with Blood 0.0.22 and a native linker, run

```sh
blood pkg fetch
blood test engine
blood build -o bbun
./bbun -p '6 * 7'
# 42
```

On Windows use `blood build -o bbun.exe` and `.\bbun.exe`. Run `bun test ./tests` to check the compiled CLI. Bun is only needed for the integration harness and development tools.

See the [repository layout](docs/development.md#repository-layout) for the engine, tests, benchmarks and site sources.

## Media kit

<div align="center">
  <a href="site/public/trailer.mp4"><img src="docs/assets/preview.gif" width="640" alt="Bloody Bun factory workers running JavaScript and TypeScript"></a>

  [Watch The Factory (60 seconds)](site/public/trailer.mp4) · [Logo](site/public/logo.png) · [X](site/public/x.png) · [LinkedIn](site/public/linkedin.png)
</div>
