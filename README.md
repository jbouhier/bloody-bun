<div align="center">
  <a href="https://notacatco.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Install](https://notacatco.github.io/bloody-bun/#install) · [Playground](https://notacatco.github.io/bloody-bun/play/) · [Docs](https://notacatco.github.io/bloody-bun/docs/) · [Benchmarks](https://notacatco.github.io/bloody-bun/results/)
</div>

Bloody Bun (`bbun`) is a [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/). It runs JavaScript and TypeScript, installs npm packages, runs tests and bundles code.

<!-- startup -->
**2.89 ms to start** with bbun 1.0.0 vs 7.26 ms with Bun 1.5.0. Median of [100 runs on Apple M3 Pro](https://notacatco.github.io/bloody-bun/results/methodology/).
<!-- /startup -->

## Get started

[Install bbun](docs/getting-started.md#install-bbun) on Windows x64, Linux x64 or macOS 15+ on Apple Silicon.

```sh
bbun -p '6 * 7'
# 42
```

In an existing project, run `bbun install`, then `bbun test`.

Use trusted scripts only. TypeScript support is partial and skips type checking. TLS and cryptographic integrations are experimental and unaudited.

[Compatibility](docs/runtime.md#ecmascript) · [Build from source](docs/getting-started.md#build-from-source) · [Development](docs/development.md#project-commands) · [Release notes](RELEASE-1.1.0.md)

## Contributing

[Report a bug or compatibility gap](https://github.com/notacatco/bloody-bun/issues/new/choose) with a minimal reproduction. [Report security issues privately](SECURITY.md). Feature requests and external pull requests are [closed](CONTRIBUTING.md).

<p align="center">
  <img src="docs/assets/preview.gif" width="256" alt="The Bloody Bun mascot gets sliced in half and returns as a ghost.">
</p>

[MIT](LICENSE) · [Third-party notices](NOTICE.md) · Maintained by [JB Bouhier](https://github.com/jbouhier)
