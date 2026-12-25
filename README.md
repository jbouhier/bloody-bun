<div align="center">
  <a href="https://github.com/jbouhier/bloody-bun/releases/latest"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  **Run JavaScript and TypeScript, install npm packages and test your code in one binary.**

  [Website](https://jbouhier.github.io/bloody-bun/) · [Install bbun](#install-bbun) · [Latest release](https://github.com/jbouhier/bloody-bun/releases/latest) · [Agent skill](skills/bbun/SKILL.md) · [Benchmarks](#benchmarks) · [Runtime docs](docs/runtime.md) · [Media kit](#media-kit)
</div>

**Bloody Bun** (`bbun`) is an experimental rewrite of [Bun](https://github.com/oven-sh/bun) in [Blood](https://blood-lang.org/) for Apple Silicon. It embeds JavaScriptCore and runs independently of Bun and Node.js.

## Install bbun

Requires macOS 15+ on Apple Silicon. The [installer](https://jbouhier.github.io/bloody-bun/install) checks the release archive against its SHA-256 checksum and installs the ad hoc signed binary in `~/.local/bin`.

```sh
curl -fsSL https://jbouhier.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
bbun --version
bbun -p '6 * 7'
```

**Using a coding agent?** Paste this into your agent.

> Set up bbun from https://github.com/jbouhier/bloody-bun and read skills/bbun/SKILL.md. Verify the installed version and run a TypeScript smoke test.

## Run and test

Try the [TypeScript example](bench/fixtures/typescript.ts) and [test suite](bench/fixtures/suite.ts) included in the repository and release archive.

With v0.5.0 or newer, `bbun test` discovers suites recursively. Pass a directory or a list of files to narrow the run. The [TSX example](bench/fixtures/view-test.tsx) uses a local JSX factory and runs without installing dependencies.

```sh
bbun bench/fixtures/view-test.tsx
bbun test bench/fixtures/check.cjs bench/fixtures/suite.ts
```

![bbun running a TypeScript module, passing a test and evaluating an expression](docs/assets/terminal.png)

In v0.6.0, [parameterized tests](bench/fixtures/parameterized.ts) support name filters and async assertions. Try `bbun test ./bench/fixtures/parameterized.ts -t "^lookup"` in this checkout.

v0.6.0 also supports [binary file I/O](docs/runtime.md#file-io). Use `await Bun.write("out/copy.bin", Bun.file("input.bin"))` to copy a file and `await Bun.file("out/copy.bin").bytes()` to read it as a Uint8Array.

## Build a single JavaScript file

Bundle a TypeScript entry and its imports, then run the output from the output directory.

```sh
bbun build bench/fixtures/typescript.ts --outfile dist/app.js
bbun dist/app.js
# 42 blood
```

The [bundler](docs/runtime.md#bundling) accepts JS, TS, JSX, TSX and JSON dependencies. It follows literal module names and keeps host APIs external.

## Serve HTTP locally

Save this as `server.ts` and run `bbun server.ts` with v0.4.0 or newer. Open [localhost](http://127.0.0.1:3000/) to see the JSON response.

```ts
const server = Bun.serve({
  port: 3000,
  async fetch(request: Request) {
    await Bun.sleep(1);
    return Response.json({ method: request.method, url: request.url });
  },
});
console.log(server.url);
```

The [HTTP implementation](src/server.blood) supports one loopback listener and buffered text bodies. See the [server limits](docs/runtime.md#http).

## Manage npm packages

Package commands require v0.3.0 or newer. Try them in a fresh directory.

```sh
bbun add is-odd@3.0.1
bbun -p 'require("is-odd")(3)'
bbun add -D @types/estree
bbun install
bbun update
bbun remove is-odd
```

Commit `package.json` and `bbun.lock`. bbun checks SHA-512 integrity before extraction, caches verified tarballs and stages dependency changes before replacing its managed tree. Lifecycle scripts stay disabled. [Current coverage](docs/runtime.md)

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

The port is partial. Type checking, full Node compatibility, code splitting and workspaces remain open. [Compatibility table](docs/runtime.md)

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
  <a href="site/public/trailer.mp4"><img src="docs/assets/preview.gif" width="640" alt="Animated trailer preview showing the bbun mascot and CLI"></a>

  [Watch the 15-second trailer](site/public/trailer.mp4) · [Logo](site/public/logo.png) · [X](site/public/x.png) · [LinkedIn](site/public/linkedin.png)
</div>
