# Development

## Project commands

Run `task` from the repository root with [Task](https://taskfile.dev/) v3 to list commands by group. For a fresh checkout, install the [build tools](#build-and-test) and run `task setup`. For site work alone, use `task site:install` and `task dev`.

### Engine and tests

| Command | Purpose |
| --- | --- |
| `task setup` | Fetch Blood packages and install site dependencies. |
| `task build` | Compile `build/bin/bbun` (`bbun.exe` on Windows). |
| `task fmt` | Run `blood fmt`. Blood 0.0.22 uses a fallback that formats only the root `package.blood`. |
| `task fmt:check` | Check formatting without writing files, as in CI. |
| `task check` | Type-check and lint the engine. |
| `task test` | Run engine tests, rebuild bbun and run integration tests. |
| `task integration` | Test the existing build. Filter with `task integration -- -k cli:`. |
| `task test262` | Run [Test262](../bbun/README.md#test262) against the existing build. Select cases with `task test262 -- built-ins/Iterator/`. |
| `task verify` | Run local CI checks, including benchmark validation and GitHub Pages. |

### Benchmarks

| Command | Purpose |
| --- | --- |
| `task bench:build` | Compile the benchmark runner as `build/bin/bench`. |
| `task bench` | Rerun all benchmarks, replace saved samples and regenerate the report. |
| `task bench:report` | Regenerate site statistics and README startup times from saved samples. |
| `task bench:check` | Test the runner, validate samples and check both generated outputs for drift. |

### Site and media

| Command | Purpose |
| --- | --- |
| `task site:install` | Install site dependencies from the lockfile. |
| `task dev` | Serve the site and docs locally. Aliases are `task site` and `task site:dev`. Change ports with `task dev -- --port 4322`. |
| `task site:build` | Build the local site in `build/site/` using saved statistics. |
| `task site:check` | Build and validate GitHub Pages in `build/pages/` with the `/bloody-bun/` base path. |
| `task site:test` | Run browser checks against the running site. Set `SITE_URL` to override the address. |
| `task film` | Render the trailer and preview GIF. |
| `task media` | Regenerate site artwork, audio and film. |

## Task outputs

| Directory | Contents |
| --- | --- |
| `build/bin/` | bbun, benchmark runner and Test262 runner. |
| `build/reports/` | Test262 results and run lock. Set `REPORT` to override the results path. |
| `build/logs/` | Latest lint, local site and GitHub Pages logs. |
| `build/screenshots/` | Browser screenshots from `task site:test`. |
| `build/site/` | Local site and native playground files. |
| `build/pages/` | GitHub Pages deployment. |

Task headings go to stderr so you can redirect command output. The compiler cache and Test262 checkout stay in `.blood/`. Benchmark data, README figures and media are tracked project files. Their locations are listed below.

## Repository layout

The [root package](../package.blood) builds one executable from [bbun.main](../bbun/src/main.blood). The [build script](../tools/build.sh) and [native CI matrix](../.github/workflows/engine.yml) use the same entry point.

### Runtime source

- [Parser](../bbun/src/parser.blood), [evaluator](../bbun/src/eval.blood) and [values](../bbun/src/values.blood) implement the interpreter.
- [Module resolution](../bbun/src/modules.blood) serves both the interpreter and [bundler](../bbun/src/bundle.blood).
- [Installer](../bbun/src/install.blood), [npm resolver](../bbun/src/npm.blood) and [archive extraction](../bbun/src/archive.blood) use Blood libraries for semver, HTTP, integrity checks and gzip.
- [HTTP](../bbun/src/web.blood) and [timers](../bbun/src/timers.blood) use Blood system capabilities.

### Tests and benchmarks

- `tests/` is a standalone Blood package. It runs the compiled CLI against command, bundle, package and HTTP cases. Portable evaluator tests live in [bbun/src/eval_tests.blood](../bbun/src/eval_tests.blood).
- `bench/` holds [benchmark runners](benchmarks.md). Both runners and integration tests use `bench/fixtures/`. The benchmarks use a [Blood registry](../bench/src/registry.blood). Integration tests use a [Blood registry](../tests/src/packages_tests.blood).
- `bench/results/` stores raw profiling samples. `bench/patches/` holds experimental changes used in those profiles.
- `site/public/` holds the raw samples for the published benchmarks. After updating samples or running one suite (for example, `task bench -- runtime`), run `task bench:report` to refresh `site/src/benchmark-data.json` and the README. Run `task site:build` to rebuild the pages.

### Documentation and site

- `docs/` contains the Markdown manual. To add a page, create `docs/<name>.md` and register its path, URL and title in [site/src/manual.ts](../site/src/manual.ts). The [content loader](../site/src/content.config.ts) also reads `bbun/README.md`.
- `site/src/pages/` defines Astro routes. Shared views live in `components/`, browser code in `scripts/` and CSS in `styles/`, all under `site/src/`.
- `site/play/` runs the optional [native playground server](playground.md). The browser playground runs in [play.worker.ts](../site/src/scripts/play.worker.ts).
- `docs/assets/` holds README images and mascot sources. `site/assets/` holds audio samples and `site/film/` holds trailer sources. Astro copies `site/public/` into the generated `build/site/` build.
- `site/tests/` contains the [static page checks](../site/tests/verify-pages.mjs) and browser checks. [skills/bbun/SKILL.md](../skills/bbun/SKILL.md) supplies the usage guide for coding agents.

## Build and test

For Windows x64, Linux x64, and macOS ARM64, follow the [platform setup guide](getting-started.md#install-bbun). Install [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22) and a native linker. The Blood suite uses Bun 1.5.0 as the reference runtime and Node.js 24 for bundle portability checks. On Windows, use the PowerShell build commands in the guide and run `blood test` from the `tests` directory for integration tests. The shell commands below target Linux and macOS.

```sh
blood pkg fetch
blood check
blood lint
blood test
mkdir -p build/bin
blood build -o build/bin/bbun
(cd tests && blood test)
./build/bin/bbun test bench/fixtures/check.cjs
```

To preview the docs, run `bun install --frozen-lockfile` and `bun run dev` in `site/`.

## Media and browser checks

Run `bun run media` in `site/` before rebuilding the site.
The [media script](../site/media.blood) uses the [mascot mark](../site/public/bun.svg),
PCM samples and benchmark results to generate the logo, banner, social cards,
sound effect, trailer and media kit [preview GIF](media.md).
Node and Playwright rasterize Blood's SVGs in Brave on macOS. Set `CHROME_PATH`
for another Chromium executable. FFmpeg with libx264 encodes the video and GIF.

To rebuild the optional 3D mascot, install the site dependencies and run the following from the repository root. The [model source](assets/mascot/model/mascot.blood) and [exporter](assets/mascot/model/export.cjs) produce `05.glb` and a PNG preview in the model directory.

```sh
cd docs/assets/mascot/model
blood run --release mascot.blood | node export.cjs
```

With the preview running at http://127.0.0.1:4321, run `node tests/verify.mjs` inside site to check both viewport sizes, chart controls, script disclosure and playback.

## Preview the platform switcher

A fresh checkout contains one saved dataset. To preview all three platforms, download the measurement artifacts from a single successful [CI run](https://github.com/jbouhier/bloody-bun/actions/workflows/ci.yml). Use a clean checkout because assembly replaces the local benchmark reports. Replace `RUN_ID` with the run ID from the URL.

```sh
gh run download RUN_ID --pattern 'measurements-*' --dir build/reports
python3 tools/assemble-benchmarks.py
task site:build
```

## Releases

Pull requests and pushes to main run [CI and releases](https://github.com/jbouhier/bloody-bun/actions/workflows/ci.yml). This workflow and manual runs of [Blood engine](https://github.com/jbouhier/bloody-bun/actions/workflows/engine.yml) build the three desktop archives. Each runner tests its extracted CLI with `--version`, an expression, and a TypeScript file. The final job verifies all three SHA-256 hashes and uploads a single `desktop-release` artifact.

To download a test build, replace `RUN_ID` with the workflow run ID from the URL.

```sh
gh run download RUN_ID --name desktop-release --dir build/download
```

To publish, align the version in `package.blood` and the CLI, then push a matching tag such as `v0.7.0`. The release workflow rebuilds the tagged commit and publishes the three archives and `SHA256SUMS.txt` after the platform tests and Pages build pass.

| Target | Archive |
| --- | --- |
| Windows x64 | `bbun-windows-x86_64.zip` |
| Linux x64 | `bbun-linux-x86_64.tar.gz` |
| macOS ARM64 | `bbun-macos-arm64.tar.gz` |

Verify the archive against `SHA256SUMS.txt` before extracting it. Use `Get-FileHash -Algorithm SHA256` on Windows, `sha256sum` on Linux, or `shasum -a 256` on macOS.
