<div align="center">
  <a href="https://github.com/jbouhier/bun-blood/releases/latest"><img src="site/public/linkedin.png" width="900" alt="bun-blood · JavaScript and TypeScript in Blood"></a>

  **Run JavaScript, load TypeScript, install npm packages and test your code in one binary.**

  [Latest release](https://github.com/jbouhier/bun-blood/releases/latest) · [Install](#install-bbun) · [Agent skill](skills/bbun/SKILL.md) · [Benchmarks](#benchmarks) · [Runtime docs](docs/runtime.md) · [Media kit](#media-kit)
</div>

`bbun` is an experimental rewrite of [Bun](https://github.com/oven-sh/bun) in [Blood](https://blood-lang.org/) for Apple Silicon. It embeds JavaScriptCore and runs independently of Bun and Node.js.

## Install bbun

Use macOS 15+ and an authenticated GitHub CLI with access to this repository. The [installer](site/public/install) checks the release archive against its SHA-256 checksum and installs the ad hoc signed binary in `~/.local/bin`.

```sh
gh api repos/jbouhier/bun-blood/contents/site/public/install -H 'Accept: application/vnd.github.raw+json' | bash
export PATH="$HOME/.local/bin:$PATH"
bbun --version
bbun -p '6 * 7'
```

**Using a coding agent?** Paste this into your agent.

> Set up bbun from https://github.com/jbouhier/bun-blood and read skills/bbun/SKILL.md. Verify the installed version and run a TypeScript smoke test.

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

bbun 0.6.6 recorded lower median times than Bun 1.5.0 in **8 of 8 runtime tests** and **5 of 5 package tests** on an Apple M3 Pro. Each row covers 100 runs per CLI with alternating execution order.

| Runtime | bbun 0.6.6 | Bun 1.5.0 | Time saved |
| --- | ---: | ---: | ---: |
| Startup | **5.95 ms** | 7.28 ms | 18.3% |
| HTML escaping | **7.34 ms** | 8.05 ms | 8.9% |
| JSON round trip | **9.43 ms** | 9.93 ms | 5.0% |
| Numeric sort | **10.60 ms** | 12.37 ms | 14.4% |
| Regular expressions | **8.08 ms** | 8.91 ms | 9.3% |
| Map lookups | **10.84 ms** | 11.58 ms | 6.4% |
| ES modules | **6.83 ms** | 8.35 ms | 18.2% |
| TypeScript | **6.69 ms** | 8.37 ms | 20.1% |

Each runtime sample starts a fresh process and checks stdout. Times include startup, execution and exit. bbun uses the system JavaScriptCore with JIT and its small VM profile. These short scripts measure CLI latency. Long-running applications may behave differently.

| Package operation | bbun 0.6.6 | Bun 1.5.0 | Time saved |
| --- | ---: | ---: | ---: |
| Install, empty cache | **5.89 ms** | 8.68 ms | 32.1% |
| Restore from lock and cache | **4.25 ms** | 6.90 ms | 38.4% |
| Add | **7.88 ms** | 8.75 ms | 10.0% |
| Remove | **6.31 ms** | 6.91 ms | 8.6% |
| Update | **5.48 ms** | 8.71 ms | 37.0% |

Both CLIs used a local HTTP registry with one direct package and one transitive dependency. The harness verified versions or removal after each command. Public npm uses HTTPS and has different network costs. These runs used [default write settings](docs/runtime.md).

[Package data](site/public/packages.json) · [Package runner](bench/packages.ts) · [Runtime data](site/public/results.json) · [Runtime runner](bench/run.ts) · [Methodology](docs/benchmarks.md)

### Single-file builds

Median milliseconds per build over 100 trials. Timings include startup and writing a new output file. Each build bundles 33 or 34 TypeScript files. Every output ran on Bun and both bbun versions produced byte-identical bundles.

| Graph | Bun 1.5.0 | bbun 0.6.5 | bbun 0.6.6 |
| --- | ---: | ---: | ---: |
| Linear chain | 9.44 | 5.39 | **4.79** |
| Shared TypeScript | 8.61 | 6.09 | **5.05** |
| Shared package | 9.52 | 6.59 | **5.47** |
| Mixed aliases | 9.26 | 6.50 | **5.41** |

[Parser counts](docs/performance.md#reusing-the-first-syntax-tree) · [Raw samples](site/public/bundles.json) · [Runner](bench/bundles.ts)

### Repeated module loads

Median nanoseconds per request over 100 trials. Each trial loads a module once, then times 128 requests from the same parent and checks object identity. Dynamic import includes awaiting the promise. These numbers exclude startup and the initial load.

| Module | Bun 1.5.0 | bbun 0.6.5 | bbun 0.6.6 |
| --- | ---: | ---: | ---: |
| CommonJS | 3720.9 | 375.0 | **347.7** |
| JSON | 3901.0 | 375.0 | **351.6** |
| TypeScript | 3764.8 | 367.2 | **343.8** |
| Dynamic import | 2018.6 | 539.1 | **523.4** |

[Resolution cache](docs/performance.md#repeated-module-loads) · [Raw samples](site/public/modules.json) · [Runner](bench/modules.ts)

### Warm HTML escaping

Median nanoseconds per call across 100 trials. Each input runs in a separate process with one warm batch before timing. Lower is faster. Startup is excluded.

bbun led on **2 of 8 isolated inputs**. When all inputs shared a process it led on 3 in the [original order](site/public/escape.json) and 2 in [reverse order](site/public/escape-reverse.json). See the [five-case analysis and order effects](docs/html-profile.md).

| Input | Bun 1.5.0 | bbun 0.6.5 | bbun 0.6.6 |
| --- | ---: | ---: | ---: |
| short plain | **23.7** | 28.4 | 28.1 |
| short markup | **58.6** | 200.2 | 200.3 |
| Latin-1 plain | **2203.1** | 6083.3 | 6000.0 |
| Latin-1 sparse | 28628.9 | **19687.5** | 19812.5 |
| Latin-1 dense | **51122.9** | 75450.0 | 75500.0 |
| UTF-16 plain | **4791.7** | 6187.5 | 6145.8 |
| UTF-16 sparse | 34337.3 | 23312.5 | **23218.8** |
| UTF-16 dense | **73575.0** | 75700.0 | 77000.0 |

[Optimization notes](docs/performance.md) · [Isolated samples](site/public/escape-isolated.json) · [Runner](bench/escape.ts)

## Inside the runtime

Blood handles [module transforms](src/modules.blood), [type erasure](src/typescript.blood), [classic JSX](src/jsx.blood), [package resolution](src/packages.blood) and the [install graph](src/install.blood). Native adapters connect Tree-sitter, JavaScriptCore and macOS libraries.

The port is partial. Type checking, full Node compatibility, code splitting and workspaces remain open. [Compatibility table](docs/runtime.md)

<details>
<summary><strong>Build, test and preview the site</strong></summary>

Install Xcode Command Line Tools, [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22), Bun and Node.js 24.

```sh
git clone https://github.com/jbouhier/bun-blood.git
cd bun-blood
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
