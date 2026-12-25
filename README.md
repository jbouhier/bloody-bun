<div align="center">
  <a href="https://jbouhier.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Docs](https://jbouhier.github.io/bloody-bun/docs/) · [Playground](https://jbouhier.github.io/bloody-bun/play/) · [Benchmarks](https://jbouhier.github.io/bloody-bun/results/) · [Releases](https://github.com/jbouhier/bloody-bun/releases/latest)
</div>

Bloody Bun (`bbun`) is an experimental [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/). The macOS release runs JavaScript and TypeScript, installs npm packages, runs tests and bundles projects. It uses the system JavaScriptCore and runs without Bun or Node.js.

<!-- startup -->
**6.53 ms to start** with bbun 0.6.9 vs 8.02 ms with Bun 1.5.0. Median of [100 runs on an Apple M3 Pro](https://jbouhier.github.io/bloody-bun/results/methodology/).
<!-- /startup -->

## Install the macOS release

For **macOS 15+ on Apple Silicon**. The installer puts `bbun` in `~/.local/bin`.

```sh
curl -fsSL https://jbouhier.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
bbun -p 'const prices = [18, 24]; prices.reduce((a, b) => a + b, 0)'
# 42
```

Use trusted scripts. TypeScript runs without type checking. See [compatibility](https://jbouhier.github.io/bloody-bun/docs/compatibility/) and the [agent skill](skills/bbun/SKILL.md).

## In development

A [portable interpreter](https://jbouhier.github.io/bloody-bun/docs/portable-engine/) written in Blood is in development for macOS ARM64, Linux x64 and ARM64, and Windows x64. Work also covers moving the Tree-sitter adapter, registry downloads and archive handling into Blood.

[Build the macOS runtime from source](https://jbouhier.github.io/bloody-bun/docs/development/)

## Media kit

<div align="center">
  <a href="site/public/trailer.mp4"><img src="docs/assets/preview.gif" width="640" alt="Bloody Bun factory workers running JavaScript and TypeScript"></a>

  [Watch The Factory (60 seconds)](site/public/trailer.mp4) · [Logo](site/public/logo.png) · [X](site/public/x.png) · [LinkedIn](site/public/linkedin.png)
</div>
