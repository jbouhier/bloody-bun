# Development

## Project commands

Install [mise](https://mise.jdx.dev/) and a native linker for [engine builds](getting-started.md#build-from-source). From the repository root, run:

```sh
mise trust
mise install
mise exec -- task setup
mise exec -- task
```

[mise.toml](../mise.toml) selects Blood, Bun, Python, Task and Blood Browser. [mise.lock](../mise.lock) records the exact versions, download URLs and checksums for macOS ARM64, Linux x64 and Windows x64. Both [engine CI](../.github/workflows/engine.yml) and [Pages CI](../.github/workflows/ci.yml) run locked installs of the tools they use.

### Blood versions

Use `mise exec -- blood --version` to check the project compiler. With mise activated, `blood` resolves to the same executable in this checkout. Outside the repo, [Blood’s standalone installer](https://github.com/anomalyco/blood#readme) supports `blood toolchain default X.Y.Z` on macOS and Linux. Its [project pin](https://github.com/anomalyco/blood/blob/v0.0.30/docs/guide/packages.md) lives in a Blood manifest. This repo keeps its sole compiler pin in `mise.toml` so CI and local builds use the same release across all three platforms.

To upgrade Blood, edit `github:anomalyco/blood` in `mise.toml`, then run:

```sh
mise exec -- task blood:update
mise exec -- task test
```

Review and commit `mise.toml`, `mise.lock`, `package.lock` and `tools/bsqlite/package.lock` together. The two package locks track Blood’s release tag. The update task leaves your standalone default unchanged.

### Other tools

To upgrade another tool, edit its version in `mise.toml`, run `mise lock --platform linux-x64,macos-arm64,windows-x64`, then run `mise install` and `mise exec -- task verify`. Review and commit both mise files together.

With mise activated in your shell, run `task` directly to list commands. Bun runs Astro, site tests and JavaScript media scripts. For site work alone, follow [Site and media](#site-and-media). The [manual setup](#build-and-test) also works without mise. Browser and media tasks have [additional requirements](#media-and-browser-checks).

### Regenerate Intl tables

Run `blood pkg fetch` first. Use the Bun version in [mise.toml](../mise.toml) to keep generated data reproducible.

- `task data:icu` regenerates calendar, locale, date label, display name, duration, list, number, relative time and time zone tables. It uses Bun’s Intl APIs, ICU metadata from `derb` (set `DERB` outside the Homebrew default), and the system zoneinfo files under `/usr/share/zoneinfo/`. Review changes when upgrading Bun or the system data.
- `bun tools/unicode-data.ts` regenerates Unicode 17 property ranges separately.

### Engine and tests

| Command | Purpose |
| --- | --- |
| `task setup` | Fetch Blood packages and install tooling and site dependencies. |
| `task build` | Compile `build/bin/bbun` (`bbun.exe` on Windows). |
| `task fmt` | Run `blood fmt`. The fallback formats only the root `package.blood` when native formatting is unavailable. |
| `task fmt:check` | Check formatting without writing files, as in CI. |
| `task check` | Type-check and lint the engine. |
| `task test` | Run engine tests, rebuild bbun and run integration tests. |
| `task integration` | Test the existing build. Filter with `task integration -- -k cli:`. |
| `task test262` | Run [Test262](../bbun/README.md#test262) against the existing build. Select cases with `task test262 -- built-ins/Iterator/`. |
| `task verify` | Type-check the TypeScript tools and run local CI checks, including benchmark validation and GitHub Pages. |

Run `python3 tools/test-web.py` against a local build for HTTP, HTTPS, streaming and WebSocket checks. The HTTPS test generates a temporary certificate with OpenSSL.

`python3 tools/prepare-build.py` prepares the pinned SQLite sources and generates ignored build identifiers from the manifest, compiler and Git revision. Re-run it before a direct Blood build after a checkout change.

Run `python3 tools/native-inventory.py` to check native dependencies, grants and backend calls against [the source inventory](../tests/compat/native.json). Review the diff before updating it with `--update`. This is a source scan. Independent security review remains necessary.

`python3 tests/fuzz/modules.py build/bin/bbun --check` compares generated extension and export-condition graphs with Bun. After `python3 tools/test-compat.py --install`, run `python3 tools/test-contract.py` to compare exit codes, output, thrown error kinds and lockfile reads with the checked-in 0.9.1 baseline and Bun 1.5.0. Pass `--previous /path/to/bbun-0.9.1` to verify the baseline. The JSON report goes to `build/reports/contract.json`.

Run `python3 tools/test-ws-pressure.py` to check WebSocket backpressure and peer reuse.

Run `python3 tools/test-web.py --stress-512` to verify 16 waves on each of four independent pools. The server holds all 512 connections open and replies in reverse order. The client verifies the wave and request ID of each response. A separate 100-batch run checks the existing 100 ms p95 limit with a 50 ms upstream delay.

Run `python3 tools/test-web.py --profile-outbound` to time batches of 64, 128, 192, 256 and 512 concurrent fetches to a separate loopback process that waits 50 ms per request. The measurement includes reading every response body. CI reports the first batch separately and requires p95 below 100 ms across 30 pooled batches at each width on every platform. A socket-level check verifies that a second wave reuses the same 512 connections. Run `python3 tools/test-web.py --profile-cold` for 20 fresh client and server pairs at 256 requests. Add `512` for a separate 512-request profile. Allow local ports to recover between repeated cold runs. A separate test holds 64 response bodies open until another origin replies.

Set `BBUN_TRACE_FETCH=1` to retain up to 4,096 events across fetch workers (2,048 per worker on Windows). On shutdown it writes request IDs, phases and nanosecond durations to stderr. The HTTP reactor exposes connection establishment and response headers as a single phase. The 512-request profile and soak check save a failure trace to `build/reports/fetch-trace.txt` when the worker exits normally. Set `BBUN_TRACE_FETCH=0` for an uninstrumented profile.

Run `python3 tools/test-fetch-soak.py` to mix 90 fast requests with 10 timeouts per batch over 100,000 requests. The test checks recovery on the slow origin and samples client memory and file descriptors or Windows handles three times. Pass `--requests 1000000` for a million requests. Use `--hours 24` for a paced run of about 100 requests per second, with resource samples, incomplete uploads and TLS probes every 15 minutes. Keep the host awake and OpenSSL available.

Run `python3 tools/test-loop-cost.py` for arithmetic calls and object access. Each sample processes 4,096 entries. The script discards five warmup runs and reports the median of 20 samples. The [Blood regression tests](../tests/src/loop_plan_tests.blood) adapt Bun's [numeric literals](https://github.com/oven-sh/bun/blob/dab3439b11934ae6b0d43a7aa57f18eb7a420723/test/js/bun/jsc/array-literals-of-numbers.test.ts) and [escaping cases](https://github.com/oven-sh/bun/blob/dab3439b11934ae6b0d43a7aa57f18eb7a420723/test/js/bun/util/escapeHTML.test.js).

Run `python3 tools/test-runtime-memory.py` to check JSON parsing across persistent HTTP batches, standalone loops and timer-driven microtasks. Each scenario samples memory after 2,000, 5,000 and 10,000 iterations. CI allows up to 10 MiB growth after warmup and caps sampled memory at 256 MiB. Windows uses the working set and Unix runners use RSS.

The HTTP and memory tests draw on Bun's [cloned bodies](https://github.com/oven-sh/bun/blob/dab3439b11934ae6b0d43a7aa57f18eb7a420723/test/js/web/fetch/body-clone.test.ts), [cancellation](https://github.com/oven-sh/bun/blob/dab3439b11934ae6b0d43a7aa57f18eb7a420723/test/js/web/fetch/fetch-stream-cancel-leak.test.ts) and [GC cadence](https://github.com/oven-sh/bun/blob/dab3439b11934ae6b0d43a7aa57f18eb7a420723/test/js/bun/gc/gc-controller-cadence.test.ts) suites. [Blood tests](../tests/src/web_tests.blood) cover observable JavaScript behavior. Python drives the sockets and samples process memory.

Run `python3 tools/test-web.py --profile-waits` on macOS, Linux or Windows to time request overlap alone. The target is a median below 100 ms for sixteen concurrent requests. CI sets `BBUN_WAIT_BATCHES=30` to report the median, p95 and maximum across 30 batches of sixteen requests. Separate tests check that a stalled upstream response lets unrelated file, DNS and HTTP work finish.

Use `python3 tools/profile-runtime.py` to compare timer scheduling and loopback throughput. Set `BBUN` to the executable under test. The first workload drains 5,000 microtasks with 5,000 future timers, then cancels the timers. The HTTP workloads compare forced close and default connection behavior, with and without short-lived cyclic objects. These are end-to-end measurements that include Python client time.

On macOS or Linux, run `python3 tools/test-web.py --profile` to measure server memory and request overlap. Set `BBUN` to compare another binary. The first workload samples resident memory after 500, 1,500 and 3,000 sequential requests that allocate promises, closures and typed arrays. It also checks that a retained closure and an unresolved promise survive. The second workload times three batches each at one and sixteen concurrent connections. Each handler waits 50 ms before responding. The timings include connection setup and client scheduling.

Run `task compat` to compare 207 package probes and 30 apps under Bun and bbun. Run `python3 tools/test-compat.py --install` to repeat the comparison on two clean installs using each runtime's lockfile. All 237 rows in the [matrix](../tests/compat/README.md) must pass for both runtimes on both installs. Each probe covers the exercised API only.

### Benchmarks

| Command | Purpose |
| --- | --- |
| `task bench:build` | Compile the benchmark runner as `build/bin/bench`. |
| `task bench` | Rerun all benchmarks, replace saved samples and regenerate the report. |
| `task bench:report` | Regenerate site statistics and README startup times from saved samples. |
| `task bench:check` | Test the runner, validate samples and check both generated outputs for drift. |

### Site and media

Run commands from the repository root with mise active. Start with `task site:install`
if you skipped `task setup`. Run `task dev` and open the URL Astro prints.
Edit the manual in `docs/` and the site in `site/src/`.

Run `task site:fmt` to apply fixes, then `task site:code` for a quick check.
[Biome](../site/biome.json) targets 99 columns and omits optional JavaScript and
TypeScript semicolons. Run `task site:check` before pushing. It builds and tests
the Pages deployment without a running dev server.

| Command | Purpose |
| --- | --- |
| `task site:install` | Install site dependencies from the lockfile. |
| `task dev` | Serve the site and docs locally. Aliases are `task site` and `task site:dev`. Change ports with `task dev -- --port 4322`. |
| `task site:lint` | Lint JavaScript and TypeScript with Biome. |
| `task site:fmt` | Apply Biome fixes, sort imports and format site files. |
| `task site:fmt:check` | Check formatting without writing files. |
| `task site:code` | Check lint, import order and formatting without building. |
| `task site:build` | Build the local site in `build/site/` using saved statistics. |
| `task site:preview` | Serve the existing local build. Pass a port with `task site:preview -- --port 4322`. |
| `task site:play` | Build the CLI and site, then start the [native playground](playground.md) on Apple Silicon. Requires `task setup`. |
| `task site:check` | Check lint, formatting and mascot physics, build GitHub Pages in `build/pages/`, then run static checks and the Blood Browser smoke test. |
| `task site:smoke` | Repeat the Blood Browser test against the existing Pages build. |
| `task site:test` | Run desktop and mobile checks against the running site. Select one suite with `task site:test -- play`. |
| `task site:bench-lines` | Rebuild [bench.wasm](../site/public/bench.wasm) after editing the [Blood shader and animation](../site/bench/src/lines.blood). Requires `wasm-ld` on PATH or `BLOOD_WASM_LD` set to its absolute path. |
| `task site:playback` | Optional Chromium check for trailer playback and captions. |
| `task site:audio` | Optional Chromium check for sound effects, mute controls and volume. |
| `task film` | Render the trailer, two shorter edits and poster. |
| `task film:shorts` | Render [both shorts](../site/film/shorts/README.md) or a selected frame range. |
| `task film:transfusion` | Render and export the [three-second film](../site/film/transfusion/README.md). |
| `task site:mascot` | Rebuild [the WebAssembly mascot](../site/mascot/README.md) with Blood and `wasm-ld`. |
| `task media:model` | Export the 3D mascot and PNG preview. |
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

For manual setup, install a native linker and the versions in [mise.toml](../mise.toml). The engine needs [Blood](https://github.com/anomalyco/blood/releases). The default tests use Bun as the reference runtime. On Windows, use the [PowerShell build commands](getting-started.md#build-from-source) and run `blood test` from the `tests` directory for integration tests. The shell commands below target Linux and macOS.

```sh
blood pkg fetch
python3 tools/prepare-build.py
blood check
blood lint
blood test
mkdir -p build/bin
blood build -o build/bin/bbun
(cd tests && blood test)
./build/bin/bbun test bench/fixtures/check.cjs
```

The SQLite workspace member uses the official bsqlite release pinned in `tools/bsqlite/package.lock`. The Python preparation script fetches and verifies that package, copies its runtime sources to `sqlite/src/upstream/`, and connects the row observer and mutation scanner. The temporary indexes use `sqlite/src/mutation_index.blood` for query planning and `sqlite/src/field_store.blood` for storage and eviction. Task and CI run this step automatically. When upgrading Blood, refresh the lock in `tools/bsqlite` and review the patch points before rebuilding.

## Media and browser checks

Run `task site:check` to build and test the site. The [smoke test](../site/tests/smoke.mjs) uses [Blood Browser](https://bloodbrowser.context.dev/) to load the site. It serves the build on a temporary loopback port under `/bloody-bun/`, checks the homepage heading and clicks each platform button to verify the download link. Run `task site:smoke` to repeat it without rebuilding.

For desktop and mobile checks, start `task dev` and run `task site:test` in another terminal. Set `SITE_URL` to override `http://127.0.0.1:4321/`. Playwright launches the Blood Browser binary installed by mise. To use a standalone binary, set `BLOOD_BROWSER_PATH` to its absolute path. Playwright uses its Chromium driver to speak the DevTools protocol with Blood Browser.

Run any `site/tests/verify-<name>.mjs` suite with `task site:test -- <name>`.
For example, `task site:test -- play --landing` checks the homepage playground.
Use `task site:test -- physics` for mascot physics without a browser.

### Optional Chromium tests

For MP4 playback, captions and Web Audio, point `CHROME_PATH` at a compatible browser executable such as Brave or Chrome. Put your machine-specific path in `mise.local.toml` at the repository root. Git ignores this file.

```toml
[env]
CHROME_PATH = "/absolute/path/to/browser"
```

With the site running, use `mise exec -- task site:playback` and `mise exec -- task site:audio`. Run `mise exec -- task site:test -- carve` to check the short-lived canvas stroke and knockout sound. Only these three checks use `CHROME_PATH`. The default tests and SVG rendering still use Blood Browser.

### Media generation

Run `task media` to regenerate tracked assets or `task film` for [the films and poster](../site/film/factory/README.md) alone. Rebuild with `task site:build`.
Run `cd site && blood run media.blood` for the artwork and loops alone. Blood rasterizes the [mascot mark](../site/public/bun.svg), the font outlines and the orbital artwork. The loop uses the same Blood slicing and ghost routines as the homepage. FFmpeg needs libx264 for the films and libvpx for the transparent WebM. See [the rendering instructions](../site/film/factory/README.md) for offline builds.

To rebuild the optional 3D mascot, run `task site:install` and `task media:model`. The [model source](assets/mascot/model/mascot.blood) and [exporter](assets/mascot/model/export.cjs) produce `05.glb` and a PNG preview in the model directory.

## Preview the platform switcher

A fresh checkout contains one saved dataset. To preview all three platforms, download the measurement artifacts from a single successful [nightly run](https://github.com/notacatco/bloody-bun/actions/workflows/ci.yml). Use a clean checkout because assembly replaces the local benchmark reports. Replace `RUN_ID` with the run ID from the URL.

```sh
gh run download RUN_ID --pattern 'measurements-*' --dir build/reports
python3 tools/assemble-benchmarks.py
task site:build
```

## Releases

On pull requests and pushes to main, site, documentation and skill edits run the Pages checks using verified development downloads and measurements from successful main runs. Main publishes the updated site. Documents inside the archives refresh with the next native build. Research and GitHub issue or pull request template edits alone skip both builds.

Runtime, test, installer, saved benchmark data and build changes run [CI and releases](https://github.com/notacatco/bloody-bun/actions/workflows/ci.yml) on Linux x64 and Windows x64. Each runner tests its extracted CLI with `--version`, an expression, and a TypeScript file. Linux also checks the saved benchmark reports. The [site installer](getting-started.md#install-bbun) uses the latest stable GitHub release. The development downloads under `/bloody-bun/downloads/` pair these two builds with the latest verified macOS ARM64 archive and all three measurement datasets from one successful main run. The Mac development build can therefore be older than the Linux and Windows downloads.

Include `[benchmarks]` in the head commit message on a push to main to rebuild all three native binaries and publish fresh measurements together.

At 03:23 UTC each night, CI rebuilds all three platforms and runs all twelve benchmark suites on each. Mac archives and benchmark datasets are retained for 30 days. If a nightly fails, regular builds keep using the last complete set. If none remains, run **CI and releases** manually on `main` with **benchmarks** enabled to refresh the artifacts. The archive job logs the source run and commit and checks all three SHA-256 hashes before uploading `desktop-release`.

To download a test build, replace `RUN_ID` with the workflow run ID from the URL.

```sh
gh run download RUN_ID --name desktop-release --dir build/download
```

Set the release version in `package.blood`. The build generates the CLI version from that manifest. Check `bbun doctor --json` on the extracted binary against `build.json` in the same archive.

For a release rehearsal, run [Blood engine](../.github/workflows/engine.yml) with benchmarks enabled and [Native Test262](../.github/workflows/test262.yml) on the same commit. Test262 has a separate trigger. Pushing a matching stable tag starts the release workflow, which publishes the three archives and `SHA256SUMS.txt` after the platform tests and Pages build pass.

| Target | Archive |
| --- | --- |
| Windows x64 | `bbun-windows-x86_64.zip` |
| Linux x64 | `bbun-linux-x86_64.tar.gz` |
| macOS ARM64 | `bbun-macos-arm64.tar.gz` |

Verify the archive against `SHA256SUMS.txt` before extracting it. Use `Get-FileHash -Algorithm SHA256` on Windows, `sha256sum` on Linux, or `shasum -a 256` on macOS.
