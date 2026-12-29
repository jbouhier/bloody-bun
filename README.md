<div align="center">
  <a href="https://notacatco.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Install](https://notacatco.github.io/bloody-bun/#install) · [Playground](https://notacatco.github.io/bloody-bun/play/) · [Docs](https://notacatco.github.io/bloody-bun/docs/) · [Benchmarks](https://notacatco.github.io/bloody-bun/results/)
</div>

Bloody Bun (`bbun`) is an experimental [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/). Run JavaScript and TypeScript, install npm packages, run tests, and bundle code on Windows, Linux, and macOS.

<!-- startup -->
**4.48 ms to start** with bbun 0.8.0 vs 12.31 ms with Bun 1.5.0. Median of [100 runs on a macOS ARM64 runner](https://notacatco.github.io/bloody-bun/results/methodology/).
<!-- /startup -->

[Compatibility](docs/runtime.md#ecmascript) · [Build from source](docs/getting-started.md#build-from-source) · [Development](docs/development.md#project-commands)

## Site and docs

Install [mise](https://mise.jdx.dev/) and run these commands from the repository root.

```sh
mise install
mise exec -- task site:install
mise exec -- task dev
```

With mise active, run `task` to list commands and `task site:check` to verify the site.
See [site development](docs/development.md#site-and-media) for editing, tests and previews.

## Contributing

[Report a bug or Bun compatibility gap](https://github.com/notacatco/bloody-bun/issues/new/choose) with a minimal reproduction. Feature requests and external pull requests are closed while Bloody Bun and Blood evolve.

See [Contributing](CONTRIBUTING.md) for supported versions and [Security](SECURITY.md) to report vulnerabilities privately.

## License

[MIT](LICENSE) for original code. See [third-party notices](NOTICE.md).

Created and maintained by [JB Bouhier](https://github.com/jbouhier).
