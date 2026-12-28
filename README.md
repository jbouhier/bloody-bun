<div align="center">
  <a href="https://jbouhier.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Docs](https://jbouhier.github.io/bloody-bun/docs/) · [Playground](https://jbouhier.github.io/bloody-bun/play/) · [Benchmarks](https://jbouhier.github.io/bloody-bun/results/) · [Releases](https://github.com/jbouhier/bloody-bun/releases/latest) · [Trailer](https://jbouhier.github.io/bloody-bun/#trailer)
</div>

Bloody Bun (`bbun`) is an experimental [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/). It includes a JavaScript runtime, package manager, test runner and bundler.

<!-- startup -->
**2.30 ms to start** with bbun 0.7.0-dev vs 7.40 ms with Bun 1.5.0. Median of [100 runs on Apple M3 Pro](https://jbouhier.github.io/bloody-bun/results/methodology/).
<!-- /startup -->

## Install on macOS 15+ (Apple Silicon)

```sh
curl -fsSL https://jbouhier.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
bbun -p '6 * 7'
# 42
```

Run trusted scripts only. TypeScript support is partial and skips type checking. See [compatibility](https://jbouhier.github.io/bloody-bun/docs/compatibility/).

## Build from source

macOS ARM64, Linux x64 and Windows x64 require Blood 0.0.22 and a native linker.

```sh
blood pkg fetch
mkdir -p build/bin
blood build -o build/bin/bbun
./build/bin/bbun -p '6 * 7'
```

On Windows, use `blood build -o build/bin/bbun.exe` and `.\build\bin\bbun.exe`.

[Development](docs/development.md) · [Test262 results](docs/runtime.md#ecmascript) · [Agent skill](skills/bbun/SKILL.md)
