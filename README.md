<div align="center">
  <a href="https://github.com/jbouhier/bloody-bun/releases/latest"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  **Run JavaScript and TypeScript on Apple Silicon with one download.**

  [Install bbun](#install-bbun) · [Playground](https://jbouhier.github.io/bloody-bun/play/) · [Benchmarks](https://jbouhier.github.io/bloody-bun/results/) · [Latest release](https://github.com/jbouhier/bloody-bun/releases/latest)
</div>

Bloody Bun (`bbun`) runs your TypeScript files directly. The same binary installs npm packages, runs tests and bundles your project into a single JavaScript file. It works without Bun or Node.js.

**6.53 ms to start** on an Apple M3 Pro, compared with 8.02 ms for Bun. That's the median of 100 runs with bbun 0.6.9 and Bun 1.5.0. [See how we measured it](docs/benchmarks.md).

## Install bbun

For **macOS 15+ on Apple Silicon**. The installer puts `bbun` in `~/.local/bin`.

```sh
curl -fsSL https://jbouhier.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
```

## Run your first TypeScript file

Try this in an empty directory.

```sh
echo 'const prices: number[] = [18, 24]; console.log(prices.reduce((a, b) => a + b))' > total.ts
bbun total.ts
# 42
```

Bundle it and run the result.

```sh
bbun build total.ts --outfile total.js
bbun total.js
# 42
```

In an existing project, use `bbun install` to install dependencies and `bbun test` to discover and run tests.

## Compatibility

Bloody Bun is an experimental port of [Bun](https://github.com/oven-sh/bun) to [Blood](https://blood-lang.org/). It strips TypeScript types without checking them. Node.js support is partial, and package lifecycle scripts are disabled.

[Runtime coverage](docs/runtime.md) · [Agent skill](skills/bbun/SKILL.md) · [Website](https://jbouhier.github.io/bloody-bun/) · [Media kit](#media-kit)

<details>
<summary><strong>Benchmark tables and runtime internals</strong></summary>

## Benchmarks

bbun 0.6.9 recorded lower median times than Bun 1.5.0 in **8 of 8 runtime tests** and **5 of 5 package tests** on an Apple M3 Pro. Each row covers 100 runs per CLI with alternating execution order.

| Runtime | bbun 0.6.9 | Bun 1.5.0 | Time saved |
| --- | ---: | ---: | ---: |
| Startup | **6.53 ms** | 8.02 ms | 18.6% |
| HTML escaping | **8.63 ms** | 9.11 ms | 5.2% |
| JSON round trip | **9.97 ms** | 10.51 ms | 5.1% |
| Numeric sort | **11.10 ms** | 13.02 ms | 14.7% |
| Regular expressions | **9.26 ms** | 10.15 ms | 8.8% |
| Map lookups | **11.20 ms** | 11.90 ms | 5.9% |
| ES modules | **8.32 ms** | 9.96 ms | 16.5% |
| TypeScript | **7.81 ms** | 9.56 ms | 18.2% |

Each runtime sample starts a fresh process and checks stdout. Times include startup, execution and exit. bbun uses the system JavaScriptCore with JIT and its small VM profile. These short scripts measure CLI latency. Long-running applications may behave differently.

| Package operation | bbun 0.6.9 | Bun 1.5.0 | Time saved |
| --- | ---: | ---: | ---: |
| Install, empty cache | **6.26 ms** | 9.24 ms | 32.3% |
| Restore from lock and cache | **4.25 ms** | 7.45 ms | 43.0% |
| Add | **7.82 ms** | 9.34 ms | 16.2% |
| Remove | **6.71 ms** | 7.72 ms | 13.0% |
| Update | **5.83 ms** | 9.13 ms | 36.2% |

Both CLIs used a local HTTP registry with one direct package and one transitive dependency. The harness verified versions or removal after each command. Public npm uses HTTPS and has different network costs. These runs used [default write settings](docs/runtime.md).

[Package data](site/public/packages.json) · [Package runner](bench/packages.ts) · [Runtime data](site/public/results.json) · [Runtime runner](bench/run.ts) · [Methodology](docs/benchmarks.md)

### Single-file builds

Median milliseconds per build over 100 trials. Timings include startup and writing a new output file. Each build bundles 33 or 34 TypeScript files. Every output ran on Bun and both bbun versions produced byte-identical bundles.

| Graph | Bun 1.5.0 | bbun 0.6.8 | bbun 0.6.9 |
| --- | ---: | ---: | ---: |
| Linear chain | 9.97 | 4.99 | **4.98** |
| Shared TypeScript | 8.92 | 5.31 | **5.26** |
| Shared package | 9.02 | 5.29 | **5.26** |
| Mixed aliases | 9.05 | 5.37 | **5.33** |

[Parser counts](docs/performance.md#reusing-the-first-syntax-tree) · [Raw samples](site/public/bundles.json) · [Runner](bench/bundles.ts)

### Repeated module loads

Median nanoseconds per request over 100 trials. Each trial loads a module once, then times 128 requests from the same parent and checks object identity. Dynamic import includes awaiting the promise. These numbers exclude startup and the initial load.

| Module | Bun 1.5.0 | bbun 0.6.8 | bbun 0.6.9 |
| --- | ---: | ---: | ---: |
| CommonJS | 3856.1 | 359.4 | **351.6** |
| JSON | 3889.3 | **343.8** | **343.8** |
| TypeScript | 3772.3 | **351.6** | **351.6** |
| Dynamic import | 1953.0 | 507.8 | **500.0** |

[Resolution cache](docs/performance.md#repeated-module-loads) · [Raw samples](site/public/modules.json) · [Runner](bench/modules.ts)

### Warm HTML escaping

Median nanoseconds per call across 100 trials. Each input runs in a separate process with one warm batch before timing. Lower is faster. Startup is excluded.

bbun led on **2 of 8 isolated inputs**. When all inputs shared a process it led on 4 in the [original order](site/public/escape.json) and 2 in [reverse order](site/public/escape-reverse.json). See the [five-case analysis and order effects](docs/html-profile.md).

| Input | Bun 1.5.0 | bbun 0.6.8 | bbun 0.6.9 |
| --- | ---: | ---: | ---: |
| short plain | **23.2** | 26.2 | 25.6 |
| short markup | **57.5** | 196.8 | 194.7 |
| Latin-1 plain | **2203.1** | 5500.0 | 4958.3 |
| Latin-1 sparse | 29265.6 | **19750.0** | 20125.0 |
| Latin-1 dense | **50833.4** | 76400.0 | 75800.0 |
| UTF-16 plain | **4793.4** | 5750.0 | 5166.7 |
| UTF-16 sparse | 34132.8 | **22812.5** | 23031.3 |
| UTF-16 dense | **73856.3** | 75400.0 | 76000.0 |

Compared with bbun 0.6.8, [long plain scans](docs/html-profile.md#long-plain-scans-in-069) took 9.8% less time for Latin-1 and 10.1% less time for UTF-16. [All 14 short-string cases](site/public/escape-boundary.json)

[Optimization notes](docs/performance.md) · [Isolated samples](site/public/escape-isolated.json) · [Runner](bench/escape.ts)

## Inside the runtime

Blood handles [module transforms](src/modules.blood), [type erasure](src/typescript.blood), [classic JSX](src/jsx.blood), [package resolution](src/packages.blood) and the [install graph](src/install.blood). Native adapters connect Tree-sitter, JavaScriptCore and macOS libraries.

</details>

<details>
<summary><strong>Build, test and preview the site</strong></summary>

Install Xcode Command Line Tools, [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22), Bun and Node.js 24.

```sh
git clone https://github.com/jbouhier/bloody-bun.git
cd bloody-bun
(cd native && bun install --ignore-scripts --frozen-lockfile)
blood pkg fetch
blood test
blood check
blood lint
bash tools/build.sh
bun test bench/cli.test.ts bench/packages.test.ts bench/web.test.ts bench/build.test.ts
cd site
bun install --frozen-lockfile
bun run dev
```

</details>

## Media kit

<div align="center">
  <a href="site/public/trailer.mp4"><img src="docs/assets/preview.gif" width="640" alt="Bloody Bun factory workers running JavaScript and TypeScript"></a>

  [Watch The Factory (60 seconds)](site/public/trailer.mp4) · [Logo](site/public/logo.png) · [X](site/public/x.png) · [LinkedIn](site/public/linkedin.png)
</div>
