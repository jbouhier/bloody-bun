# Getting started

Build the [Blood engine](../engine/README.md) from source for Windows x64, macOS ARM64 or Linux x64. The macOS installer below downloads the published release.

To try a snippet without installing anything, open the [playground](https://jbouhier.github.io/bloody-bun/play/). The browser runs [QuickJS](playground.md#engines).

## Install bbun

For **macOS 15+ on Apple Silicon**. The installer puts `bbun` in `~/.local/bin`.

```sh
curl -fsSL https://jbouhier.github.io/bloody-bun/install | bash
export PATH="$HOME/.local/bin:$PATH"
```

Check the installed version with `bbun --version`. The installer downloads the [latest release](https://github.com/jbouhier/bloody-bun/releases/latest). Add the PATH line to your shell profile to keep it across sessions.

## Run your first TypeScript file

Try this in an empty directory.

```sh
echo 'const prices: number[] = [18, 24]; console.log(prices.reduce((a, b) => a + b))' > total.ts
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
