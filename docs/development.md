# Development

## Repository layout

The [package manifest](../package.blood) selects [bbun.main](../src/main.blood) and lists the native sources linked into `./bbun`.

### Runtime source

- `src/` implements the macOS CLI, module loader, transforms and package manager. The Tree-sitter parser and registry adapters live in [src/parser.c](../src/parser.c) and [src/registry.c](../src/registry.c).
- `native/src/` contains C adapters for [JavaScriptCore](../native/src/jsc.c), [fetch](../native/src/fetch.c) and [HTTP servers](../native/src/server.c). [native/package.json](../native/package.json) pins the Tree-sitter packages used by the macOS build.
- `tools/` holds the build script and JIT signing entitlements. `.github/workflows/` runs [macOS tests, releases and site deployment](../.github/workflows/ci.yml).

### Tests and benchmarks

- `tests/` runs the compiled macOS CLI against command, bundle, package and HTTP cases.
- `bench/` holds [benchmark runners](benchmarks.md). Both runners and integration tests use `bench/fixtures/`. The [local registry](../bench/registry.ts) serves package tests and benchmarks.
- `bench/results/` stores raw profiling samples. `bench/patches/` holds experimental changes used in those profiles. Published chart data lives in `site/public/`. Run `bun bench/report.ts --check` to validate the published samples and README startup numbers.

### Documentation and site

- `docs/` contains the [runtime guide](runtime.md), [benchmark methodology](benchmarks.md) and performance notes.
- `site/src/pages/` defines Astro routes. Shared views live in `components/`, browser code in `scripts/` and CSS in `styles/`, all under `site/src/`.
- `site/play/` runs the optional [native playground server](playground.md). The browser playground runs in [play.worker.ts](../site/src/scripts/play.worker.ts).
- `docs/assets/` holds README images and mascot sources. `site/assets/` holds audio samples and `site/film/` holds trailer sources. Astro copies `site/public/` into the generated `site/dist/` build.
- `site/tests/` contains the [static page checks](../site/tests/verify-pages.mjs) and browser checks. [skills/bbun/SKILL.md](../skills/bbun/SKILL.md) supplies the usage guide for coding agents.
