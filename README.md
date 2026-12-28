<div align="center">
  <a href="https://notacatco.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Install](https://notacatco.github.io/bloody-bun/#install) · [Playground](https://notacatco.github.io/bloody-bun/play/) · [Docs](https://notacatco.github.io/bloody-bun/docs/) · [Benchmarks](https://notacatco.github.io/bloody-bun/results/)
</div>

Bloody Bun (`bbun`) is an experimental [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/). Run JavaScript and TypeScript, install npm packages, run tests, and bundle code on Windows, Linux, and macOS.

<!-- startup -->
**2.76 ms to start** with bbun 0.7.0 vs 9.30 ms with Bun 1.5.0. Median of [100 runs on Apple M3 Pro](https://notacatco.github.io/bloody-bun/results/methodology/).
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

Created and maintained by [JB Bouhier](https://github.com/jbouhier).
