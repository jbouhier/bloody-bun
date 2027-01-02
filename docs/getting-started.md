# Getting started

Bloody Bun runs JavaScript and TypeScript on Windows, Linux, and macOS. The same CLI installs npm packages, runs tests, and bundles code.

Run only scripts you trust. [TypeScript support](runtime.md) is partial and skips type checking.

To try a snippet without installing anything, open the [playground](https://notacatco.github.io/bloody-bun/play/). The browser runs [QuickJS](playground.md#engines).

## Install bbun

The [install selector](https://notacatco.github.io/bloody-bun/#install) uses the [latest stable release](https://github.com/notacatco/bloody-bun/releases/latest). Confirm your OS and CPU before running the command. Both installers verify SHA-256 and run `bbun --version`.

### Install on Windows x64

```powershell
Invoke-RestMethod https://notacatco.github.io/bloody-bun/install.ps1 | Invoke-Expression
```

PowerShell adds `%LOCALAPPDATA%\bbun\bin` to the current session. Add it to your user PATH for future sessions.

### Linux x64 and macOS 15+ on Apple Silicon

```sh
curl -fsSL https://notacatco.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
```

Add the PATH line to your shell profile for future sessions.

### Install a specific version

Download the archive for Windows x64, Linux x64 or macOS ARM64 and `SHA256SUMS.txt` from the [1.1.0 release](https://github.com/notacatco/bloody-bun/releases/tag/v1.1.0). [Verify the checksum](development.md#releases), extract the archive and run `.\bbun.exe --version` in PowerShell or `./bbun --version` on Linux and macOS. Expect `1.1.0`. Read the [upgrade notes](../RELEASE-1.1.0.md#upgrade) for changes since 1.0.0.

Upgrading from 0.9.1? Keep your existing `bbun.lock`. Review the [export resolution and test timeout changes](../RELEASE-1.0.0.md#upgrade).

## Build from source

On Apple Silicon, install Xcode Command Line Tools with Apple Clang 17+ or use upstream Clang 18+. Install Python 3 and a native linker and clone the [repository](https://github.com/notacatco/bloody-bun). From the repository root, run `mise install` with [mise](development.md#project-commands) activated, or install the [Blood compiler](https://github.com/anomalyco/blood/releases) version listed in [mise.toml](../mise.toml) manually. Run the commands below from the repository root.

The first native build needs a C toolchain and network access for the pinned AWS-LC and Argon2 archive. Blood verifies the target archive against its package manifest. Run `bbun doctor --json` after building to inspect the result.

### Windows x64

```powershell
blood pkg fetch
python tools/prepare-build.py
New-Item -ItemType Directory -Force build/bin | Out-Null
blood build -o build/bin/bbun.exe
$env:Path = "$PWD\build\bin;$env:Path"
bbun -p '6 * 7'
# 42
```

### Linux x64 and macOS ARM64

```sh
blood pkg fetch
python3 tools/prepare-build.py
mkdir -p build/bin
blood build -o build/bin/bbun
export PATH="$PWD/build/bin:$PATH"
bbun -p '6 * 7'
# 42
```

Both builds add `bbun` to the current shell’s PATH. To keep using it in new sessions, add the absolute path to `build/bin` to your user PATH.

## Run your first TypeScript file

In an empty directory, save this code as `total.ts`.

```ts
const prices: number[] = [18, 24]
console.log(prices.reduce((a, b) => a + b))
```

Run it in PowerShell or your terminal.

```sh
bbun total.ts
# 42
```

Bundle it and run the result.

```sh
bbun build total.ts --outfile total.js
bbun total.js
# 42
```

In an existing project, use `bbun install` to install dependencies and `bbun test` to discover and run tests.

See the [CLI reference](cli.md), [package manager](packages.md) and [runtime limits](runtime.md#boundaries).
