<div align="center">
  <a href="https://jbouhier.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Docs](https://jbouhier.github.io/bloody-bun/docs/) · [Playground](https://jbouhier.github.io/bloody-bun/play/) · [Benchmarks](https://jbouhier.github.io/bloody-bun/results/) · [Releases](https://github.com/jbouhier/bloody-bun/releases/latest) · [▶ Watch trailer (60s)](https://jbouhier.github.io/bloody-bun/#trailer)
</div>

Bloody Bun (`bbun`) is an experimental [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/). The interpreter, package manager, test runner and bundler are written in Blood. Build from source on Windows x64, macOS ARM64 or Linux x64.

<!-- startup -->
**2.41 ms to start** with bbun 0.7.0-dev vs 7.93 ms with Bun 1.5.0. Median of [100 runs on Apple M3 Pro](https://jbouhier.github.io/bloody-bun/results/methodology/).

bbun had a lower median in 8/8 runtime cases, 5/5 package operations, 0/4 cached imports, 4/4 builds, 0/8 isolated HTML inputs.

[JSON round trip (25,000 objects)](docs/benchmarks.md#json-profile) took **4.81 ms** on bbun and 14.17 ms on Bun. bbun finished first in 100 of 100 [pairs](site/public/results.json), including startup and exit.

**Full JSON materialization without startup, 25,000 unique names and shuffled IDs**. Each run reads all 50,000 fields and verifies the checksum of 3,906,204,637,500 inside the timer. Medians from [100 pairs](site/public/json-phases.json).

| Phase | bbun | Bun | bbun wins |
| --- | ---: | ---: | ---: |
| Array.from | 0.535 ms | 1.026 ms | 100/100 |
| JSON.stringify | 0.268 ms | 0.504 ms | 100/100 |
| JSON.parse | 0.598 ms | 1.536 ms | 100/100 |
| Read and verify | 0.547 ms | 1.078 ms | 100/100 |
| Total | 1.955 ms | 4.154 ms | 100/100 |

[Numeric sort (50,000 elements)](docs/benchmarks.md#numeric-sort-profile) took **6.35 ms** on bbun and 12.91 ms on Bun.

[Regex (50,000 repetitions)](docs/benchmarks.md#regex-profile) took **6.87 ms** on bbun and 9.61 ms on Bun.

[Map (100,000 entries)](docs/benchmarks.md#map-profile) took **5.85 ms** on bbun and 12.17 ms on Bun.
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

The [Blood engine](engine/README.md) runs JavaScript, a subset of TypeScript and JSX, modules, timers, file I/O and HTTP. Native CI runs the integration suite on all three platforms.

**ECMAScript.** The source build passed all **103,970 Test262 scenarios** across 54,111 files on macOS ARM64, including Intl and staging tests. See the [suite revision, coverage and limits](docs/runtime.md#ecmascript) or [reproduce the run](engine/README.md#test262).

From a checkout with Blood 0.0.22 and a native linker, run

```sh
blood pkg fetch
blood test engine
blood build -o bbun
./bbun -p '6 * 7'
# 42
```

On Windows use `blood build -o bbun.exe` and `.\bbun.exe`. Run `bun test ./tests` to check the compiled CLI. The integration tests use Bun. The [Blood benchmark harness](docs/benchmarks.md) uses Bun as the comparison runtime.

See the [repository layout](docs/development.md#repository-layout) for the engine, tests, benchmarks and site sources.
