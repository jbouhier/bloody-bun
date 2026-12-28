# Development

## Project commands

With [Task](https://taskfile.dev/) v3 installed, run `task` at the repository root to list commands.
Run `task setup` once after installing the [build tools](#build-and-test).
For site work alone, run `task site:install` followed by `task dev`.

| Command | Action |
| --- | --- |
| `task dev` | Serve the site and docs locally. Use `task dev -- --port 4322` to change ports. |
| `task build` | Compile bbun. |
| `task test` | Run engine tests, rebuild bbun and run integration tests. |
| `task integration -- -k cli:` | Run matching Blood integration tests against the existing build. |
| `task test262 -- built-ins/Iterator/` | Run selected [Test262 scenarios](../engine/README.md#test262). |
| `task bench:build` | Compile the Blood benchmark runner as `./build-bench`. |
| `task bench:report` | Regenerate site statistics and README startup times from saved samples. |
| `task bench:check` | Test the runner, validate saved samples and check that site statistics and README startup times are current. |
| `task bench` | Rerun all benchmarks, replace saved samples and regenerate the report. |
| `task site:build` | Build the site into `site/dist/` using the saved statistics. Requires only the site dependencies. |
| `task site:check` | Build and validate the GitHub Pages output. |
| `task site:test` | Run browser checks against the running site in a second terminal. |
| `task verify` | Run the local CI checks, including benchmark validation and Pages. |

## Repository layout

The [root package](../package.blood) builds one executable from [engine.main](../engine/src/main.blood). The [build script](../tools/build.sh) and [native CI matrix](../.github/workflows/engine.yml) use the same entry point.

### Runtime source

- [Parser](../engine/src/parser.blood), [evaluator](../engine/src/eval.blood) and [values](../engine/src/values.blood) implement the interpreter.
- [Module resolution](../engine/src/modules.blood) serves both the interpreter and [bundler](../engine/src/bundle.blood).
- [Installer](../engine/src/install.blood), [npm resolver](../engine/src/npm.blood) and [archive extraction](../engine/src/archive.blood) use Blood libraries for semver, HTTP, integrity checks and gzip.
- [HTTP](../engine/src/web.blood) and [timers](../engine/src/timers.blood) use Blood system capabilities.

### Tests and benchmarks

- `tests/` is a standalone Blood package. It runs the compiled CLI against command, bundle, package and HTTP cases. Portable evaluator tests live in [engine/src/eval_tests.blood](../engine/src/eval_tests.blood).
- `bench/` holds [benchmark runners](benchmarks.md). Both runners and integration tests use `bench/fixtures/`. The benchmarks use a [Blood registry](../bench/src/registry.blood). Integration tests use a [Blood registry](../tests/src/packages_tests.blood).
- `bench/results/` stores raw profiling samples. `bench/patches/` holds experimental changes used in those profiles.
- `site/public/` holds the raw samples for the published benchmarks. After updating samples or running one suite (for example, `task bench -- runtime`), run `task bench:report` to refresh `site/src/benchmark-data.json` and the README. Run `task site:build` to rebuild the pages.

### Documentation and site

- `docs/` contains the Markdown manual. To add a page, create `docs/<name>.md` and register its path, URL and title in [site/src/manual.ts](../site/src/manual.ts). The [content loader](../site/src/content.config.ts) also reads `engine/README.md`.
- `site/src/pages/` defines Astro routes. Shared views live in `components/`, browser code in `scripts/` and CSS in `styles/`, all under `site/src/`.
- `site/play/` runs the optional [native playground server](playground.md). The browser playground runs in [play.worker.ts](../site/src/scripts/play.worker.ts).
- `docs/assets/` holds README images and mascot sources. `site/assets/` holds audio samples and `site/film/` holds trailer sources. Astro copies `site/public/` into the generated `site/dist/` build.
- `site/tests/` contains the [static page checks](../site/tests/verify-pages.mjs) and browser checks. [skills/bbun/SKILL.md](../skills/bbun/SKILL.md) supplies the usage guide for coding agents.

## Build and test

Install [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22) and a native linker. The Blood suite uses Bun 1.5.0 as the reference runtime and Node.js 24 for bundle portability checks. Use `bbun.exe` as the output filename on Windows.

```sh
blood pkg fetch
blood check
blood lint engine
blood test
blood build -o bbun
(cd tests && blood test)
./bbun test bench/fixtures/check.cjs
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

## Releases

GitHub Actions checks pull requests and pushes to main. To cut a release, align the package and CLI versions, commit and push, then push a matching tag such as `v0.3.0`. The workflow tests the tagged source on macOS, packages the arm64 executable and publishes a [GitHub release](https://github.com/jbouhier/bloody-bun/releases/latest). Verify the downloaded archive with `shasum -a 256 -c SHA256SUMS.txt`.
