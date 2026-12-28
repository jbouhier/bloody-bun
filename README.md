<div align="center">
  <a href="https://notacatco.github.io/bloody-bun/"><img src="docs/assets/banner.png" width="900" alt="Bloody Bun. Bun, rewritten in Blood."></a>

  [Docs](https://notacatco.github.io/bloody-bun/docs/) · [Playground](https://notacatco.github.io/bloody-bun/play/) · [Benchmarks](https://notacatco.github.io/bloody-bun/results/) · [Releases](https://github.com/notacatco/bloody-bun/releases/latest) · [Trailer](https://notacatco.github.io/bloody-bun/#trailer)
</div>

Bloody Bun (`bbun`) is an experimental [Bun](https://github.com/oven-sh/bun) port written in [Blood](https://blood-lang.org/) for **Windows, Linux, and macOS**. Run JavaScript and TypeScript, install npm packages, run tests, and bundle code.

## Install the latest stable release

[Choose your platform](https://notacatco.github.io/bloody-bun/#install) or use the commands below. Both installers verify the archive against the release’s SHA-256 checksums.

### Windows x64

```powershell
Invoke-RestMethod https://notacatco.github.io/bloody-bun/install.ps1 | Invoke-Expression
bbun --version
```

### Linux x64 and macOS 15+ on Apple Silicon

```sh
curl -fsSL https://notacatco.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
bbun --version
```

## Build from source

Build from a checkout with [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22) and a native linker. Run these commands from the repository root.

### Build on Windows x64

```powershell
blood pkg fetch
New-Item -ItemType Directory -Force build/bin | Out-Null
blood build -o build/bin/bbun.exe
$env:Path = "$PWD\build\bin;$env:Path"
bbun -p '6 * 7'
# 42
```

### Linux x64 and macOS ARM64

```sh
blood pkg fetch
mkdir -p build/bin
blood build -o build/bin/bbun
export PATH="$PWD/build/bin:$PATH"
bbun -p '6 * 7'
# 42
```

Run trusted scripts only. TypeScript support is partial and skips type checking. See [compatibility](https://notacatco.github.io/bloody-bun/docs/compatibility/).

## Startup benchmark

<!-- startup -->
**2.76 ms to start** with bbun 0.7.0 vs 9.30 ms with Bun 1.5.0. Median of [100 runs on Apple M3 Pro](https://notacatco.github.io/bloody-bun/results/methodology/).
<!-- /startup -->

[Development](docs/development.md) · [Test262 results](docs/runtime.md#ecmascript) · [Agent skill](skills/bbun/SKILL.md)

Created and maintained by [JB Bouhier](https://github.com/jbouhier).
