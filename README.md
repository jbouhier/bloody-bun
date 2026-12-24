<div align="center">
  <img src="site/public/logo.png" width="150" alt="A smiling steamed bun shaped like a drop of blood">
  <h1>bun-blood</h1>

  **An experimental port of Bun’s JavaScript CLI to Blood.**

  [Latest release](https://github.com/jbouhier/bun-blood/releases/latest) · [Get started](#get-started) · [Runtime support](docs/runtime.md) · [Benchmarks](#benchmarks) · [Trailer](site/public/trailer.mp4) · [Media kit](#media-kit)
</div>

Run JavaScript and TypeScript, load local ES and CommonJS modules and test scripts on Apple Silicon. Blood handles the command line, file loading and HTML escaping. A C bridge embeds macOS JavaScriptCore.

This is an independent, partial rewrite of [Bun](https://github.com/oven-sh/bun). Type checking, Node compatibility, the package manager, bundler and HTTP server are still ahead. [See the compatibility table](docs/runtime.md).

## Get started

Use macOS 15 or newer on Apple Silicon, Xcode Command Line Tools, Bun for build dependencies and [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22).

```sh
git clone https://github.com/jbouhier/bun-blood.git
cd bun-blood
export PATH="$HOME/.blood/bin:$PATH"
(cd native && bun install --ignore-scripts --frozen-lockfile)
blood build -o bbun
./bbun -p 'Bun.escapeHTML("<hello>")'
./bbun run bench/fixtures/typescript.ts
./bbun test bench/fixtures/suite.ts
```

The compiled `bbun` executable runs independently of Bun. Install Bun to reproduce the comparison and build the Astro site.

## Benchmarks

Median milliseconds from launch to exit on an Apple M3 Pro. Each cell covers 100 fresh processes. All 1,600 timed runs matched the expected stdout for their script.

| Script | bun-blood 0.2.1 | Bun 1.5.0 |
| --- | ---: | ---: |
| Startup | **4.88** | 7.48 |
| HTML escaping | **6.75** | 8.24 |
| JSON round trip | **8.80** | 10.20 |
| Numeric sort | 15.61 | **12.50** |
| Regular expressions | 10.86 | **9.29** |
| Map lookups | 15.43 | **11.79** |
| ES modules | **5.60** | 8.64 |
| TypeScript | **5.37** | 8.45 |

These short scripts include startup cost. The two runtimes differ in features and JavaScriptCore versions.

[Run the site and benchmarks](docs/benchmarks.md) · [Raw data](site/public/results.json) · [Benchmark code](bench/run.ts)

## Development

```sh
blood test
blood check
blood lint
blood build -o bbun
bun test bench/cli.test.ts
cd site
bun install --frozen-lockfile
bun run dev
```

[Architecture](docs/runtime.md#implementation) · [Blood guide](https://github.com/anomalyco/blood/tree/main/docs/guide) · [Bun docs](https://bun.com/docs)

## Media kit

[Logo](site/public/logo.png) · [X image](site/public/x.png) · [LinkedIn image](site/public/linkedin.png) · [15-second silent trailer](site/public/trailer.mp4)

[![bun-blood trailer cover](site/public/x.png)](site/public/trailer.mp4)
