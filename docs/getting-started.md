# Getting started

Bloody Bun runs JavaScript and TypeScript on Windows, Linux, and macOS. The same CLI installs npm packages, runs tests, and bundles code.

To try a snippet without installing anything, open the [playground](https://jbouhier.github.io/bloody-bun/play/). The browser runs [QuickJS](playground.md#engines).

## Install bbun

The [install selector](https://jbouhier.github.io/bloody-bun/#install) shows the tested development build from main for Windows x64, Linux x64, or macOS ARM64. Check the OS and CPU before installing. Use the buttons to change the target independently of the benchmark selection.

The PowerShell installer places `bbun.exe` in `%LOCALAPPDATA%\bbun\bin`. The Bash installer places `bbun` in `~/.local/bin`. Both check SHA-256 and run `bbun --version`. Add the directory to your PATH for future sessions.

For a tagged build, check [Releases](https://github.com/jbouhier/bloody-bun/releases/latest) for your platform. Download the archive and `SHA256SUMS.txt`, [verify the checksum](development.md#releases), and extract the archive. Run `.\bbun.exe --version` in PowerShell or `./bbun --version` on Linux and macOS. Add the extracted directory to your PATH to use `bbun` from any project.

If your platform is missing from the release, use the source build below.

Build from a [source checkout](https://github.com/jbouhier/bloody-bun) with [Blood 0.0.22](https://github.com/anomalyco/blood/releases/tag/v0.0.22) and a native linker. Run these commands from the repository root.

### Windows x64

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

Both builds add `bbun` to the current shell’s PATH. To keep using it in new sessions, add the absolute path to `build/bin` to your user PATH.

### Prebuilt installer for macOS 15+ on Apple Silicon

The installer puts `bbun` in `~/.local/bin`.

```sh
curl -fsSL https://jbouhier.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
```

Check the installed version with `bbun --version`. The installer downloads the [latest release](https://github.com/jbouhier/bloody-bun/releases/latest). Add the PATH line to your shell profile to keep it across sessions.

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
