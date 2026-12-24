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
blood build -o bun-blood
./bun-blood -p 'Bun.escapeHTML("<hello>")'
./bun-blood run bench/fixtures/typescript.ts
./bun-blood test bench/fixtures/suite.ts
```

The compiled executable runs independently of Bun. Install Bun to reproduce the comparison and build the Astro site.

## Benchmarks

Median milliseconds from launch to exit on an Apple M3 Pro. Each cell covers 100 fresh processes. All 1,600 timed runs matched the expected stdout for their script.

| Script | bun-blood 0.2.0 | Bun 1.5.0 |
| --- | ---: | ---: |
| Startup | **5.47** | 8.24 |
| HTML escaping | **7.64** | 8.94 |
| JSON round trip | **8.64** | 9.96 |
| Numeric sort | 15.37 | **12.27** |
| Regular expressions | 11.14 | **9.57** |
| Map lookups | 15.60 | **11.93** |
| ES modules | **5.28** | 8.10 |
| TypeScript | **5.28** | 8.30 |

These short scripts include startup cost. The two runtimes differ in features and JavaScriptCore versions.

[Run the site and benchmarks](docs/benchmarks.md) · [Raw data](site/public/results.json) · [Benchmark code](bench/run.ts)

## Development

```sh
blood test
blood check
blood lint
blood build -o bun-blood
bun test bench/cli.test.ts
cd site
bun install --frozen-lockfile
bun run dev
```

[Architecture](docs/runtime.md#implementation) · [Blood guide](https://github.com/anomalyco/blood/tree/main/docs/guide) · [Bun docs](https://bun.com/docs)

## Media kit

[Logo](site/public/logo.png) · [X image](site/public/x.png) · [LinkedIn image](site/public/linkedin.png) · [15-second silent trailer](site/public/trailer.mp4)

[![bun-blood trailer cover](site/public/x.png)](site/public/trailer.mp4)
