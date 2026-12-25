# Development

## Repository layout

The [root package](../package.blood) builds one executable from [engine.main](../engine/src/main.blood). The [build script](../tools/build.sh) and [native CI matrix](../.github/workflows/engine.yml) use the same entry point.

### Runtime source

- [Parser](../engine/src/parser.blood), [evaluator](../engine/src/eval.blood) and [values](../engine/src/values.blood) implement the interpreter.
- [Module resolution](../engine/src/modules.blood) serves both the interpreter and [bundler](../engine/src/bundle.blood).
- [Installer](../engine/src/install.blood), [npm resolver](../engine/src/npm.blood) and [archive extraction](../engine/src/archive.blood) use Blood libraries for semver, HTTP, integrity checks and gzip.
- [HTTP](../engine/src/web.blood) and [timers](../engine/src/timers.blood) use Blood system capabilities.

## Build and test

Install [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22) and a native linker. CI uses Bun 1.5.0 and Node.js 24 for integration checks. Use `bbun.exe` as the output filename on Windows.

```sh
blood pkg fetch
blood check
blood lint engine
blood test
blood build -o bbun
bun test ./tests
./bbun test bench/fixtures/check.cjs
```

To preview the docs, run `bun install --frozen-lockfile` and `bun run dev` in `site/`.

## Media and browser checks

Run `bun run media` in `site/` before rebuilding the site.
The [media script](../site/media.blood) uses the [mascot](bloody-bun/stills/05.png),
PCM samples and benchmark results to generate the logo, banner, social cards,
sound effect, trailer and README preview GIF.
Node and Playwright rasterize Blood's SVGs in Brave on macOS. Set `CHROME_PATH`
for another Chromium executable. FFmpeg with libx264 encodes the video and GIF.

With the preview running at http://127.0.0.1:4321, run `node verify.mjs` inside site to check both viewport sizes, chart controls, script disclosure and playback.

## Releases

GitHub Actions checks pull requests and pushes to main. To cut a release, align the package and CLI versions, commit and push, then push a matching tag such as `v0.3.0`. The workflow tests the tagged source on macOS, packages the arm64 executable and publishes a [GitHub release](https://github.com/jbouhier/bloody-bun/releases/latest). Verify the downloaded archive with `shasum -a 256 -c SHA256SUMS.txt`.
