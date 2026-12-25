# Development

## Build the macOS compatibility runtime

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

`bash tools/build.sh` writes the compatibility executable to `./bbun`. It applies an ad hoc macOS signature with the JIT entitlement. Apple has not notarized this build. macOS policies may restrict JIT execution.

## Implementation

- [Blood CLI and injected JavaScript globals](../src/main.blood) parse arguments, serialize argv as JSON, register tests, handle errors and escape HTML.
- [Module transforms](../src/modules.blood) and [type erasure](../src/typescript.blood) consume a preorder syntax tree from the [parser adapter](../src/parser.c).
- [Install graph](../src/install.blood), [version selection](../src/npm.blood) and [native archive handling](../src/registry.c) use the Blood semver and HTTP libraries, macOS libcurl, CommonCrypto and libarchive.
- [Package resolver](../src/packages.blood) reads package.json through Blood’s JSON cursor. It loads dependencies already present on disk.
- [Blood loader](../src/loader.blood) resolves local paths and reads files through std.sys.Fs. Tests use an in-memory file system.
- [Native bridge](../src/jsc.c) calls Apple's JavaScriptCore C API and connects callbacks, output and clocks. One global context runs per invocation. The bridge assumes one invocation per process.
- [Integration tests](../bench/cli.test.ts) execute the compiled binary. [Example tests](../bench/fixtures/check.cjs) run inside bbun.

## Documentation and site

To add a page, create `docs/<name>.md` and register its path, URL and title in [site/src/manual.ts](../site/src/manual.ts). The [content loader](../site/src/content.config.ts) also reads `engine/README.md`.

From `site/`, run `bun run build --base /bloody-bun/` and `node verify-pages.mjs` to check links and headings. From the repository root, run `bun bench/report.ts --check` to validate the published samples and README startup numbers.

## Media and browser checks

Run `bun run media` in `site/` before rebuilding the site.
The [media script](../site/media.blood) uses the [mascot](bloody-bun/stills/05.png),
PCM samples and benchmark results to generate the logo, banner, social cards,
sound effect, trailer and README preview GIF.
Node and Playwright rasterize Blood's SVGs in Brave on macOS. Set `CHROME_PATH`
for another Chromium executable. FFmpeg with libx264 encodes the video and GIF.

With the preview running at http://127.0.0.1:4321, run `node verify.mjs` inside site to check both viewport sizes, chart controls, script disclosure and playback.

## Releases

GitHub Actions checks pull requests and pushes to main. To cut a release, align the package and CLI versions, commit and push, then push a matching tag such as `v0.3.0`. The workflow tests the tagged source on macOS, packages the ad hoc signed arm64 executable and publishes a [GitHub release](https://github.com/jbouhier/bloody-bun/releases/latest). Verify the downloaded archive with `shasum -a 256 -c SHA256SUMS.txt`.
