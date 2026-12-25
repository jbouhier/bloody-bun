---
name: bbun
description: Install or update the bbun CLI from jbouhier/bun-blood, run JavaScript and TypeScript with bbun, manage npm dependencies in projects using bbun.lock, or work on the Blood implementation. Use when bbun or bun-blood is requested or the project already uses bbun.
---

# bbun

The project is bun-blood. The executable is `bbun`. Run it on macOS 15+ on Apple Silicon. Check `uname -sm`, `command -v bbun` and `bbun --version`. Package commands require v0.3.0 or newer.

## Set up the CLI

When installation is requested, use the latest release. Private downloads require GitHub CLI access to jbouhier/bun-blood. Inspect the installer before running it. In a checkout use `site/public/install`. Otherwise fetch the same file with authenticated GitHub CLI.

```sh
installer=$(mktemp)
gh api repos/jbouhier/bun-blood/contents/site/public/install -H 'Accept: application/vnd.github.raw+json' > "$installer" && cat "$installer"
```

After reviewing the downloaded file, run these commands in the same shell.

```sh
bash "$installer"
export PATH="$HOME/.local/bin:$PATH"
bbun --version
bbun -p '6 * 7'
```

Expect `42`. The installer verifies the SHA-256 checksum and places the ad hoc signed executable in `~/.local/bin`. Use an absolute `BBUN_BIN_DIR` for an alternate destination. If access fails, identify the missing repository permission or authentication. Keep tokens out of command arguments and logs.

## Run a project

Use the directory containing package.json. Check its scripts and lockfiles before making changes. For a project using another package manager, follow its existing workflow unless migration was requested. bbun rebuilds its managed node_modules on every package operation. The first replacement of an unmanaged tree moves the old tree to a printed backup path.

- `bbun install` restores dependencies and devDependencies using bbun.lock and verified cached archives.
- `bbun add is-odd` saves a caret range. `bbun add is-odd@3.0.1` pins the version. `bbun add -D @types/estree` adds a dev dependency.
- `bbun update is-odd` resolves the named direct dependency within its range. `bbun update` refreshes the graph. Exact pins stay pinned.
- `bbun remove is-odd` prunes unused packages. Review package.json and bbun.lock together.
- `bbun run src/main.ts` executes a file. `bbun test test/example.ts` runs one file using the supported bun:test subset. On v0.5.0 and newer, use `bbun test` for discovery or pass directories. Import test helpers from `bun:test`. JSX and TSX use the classic factory and require React in scope.

When `bbun --help` lists `-t pattern`, use `bbun test -t "suite case" tests` to select cases by regular expression. Await `expect(promise).resolves` and `.rejects` assertions.

With v0.6.0 or newer, use `bbun build src/main.ts --outfile dist/app.js` to bundle one entry. Run `bbun dist/app.js` to verify it. Use literal module names. Built-ins, file reads and other assets still need the host. Review embedded sources before sharing.

Check `bbun -p "typeof Bun.write"` before writing files. Use `await Bun.file(path).bytes()` for binary reads. Writes replace existing content unless you use the Node append or exclusive flags.

With v0.4.0 or newer, use `Bun.serve({port: 0, fetch})` for local HTTP tests. Read `server.url` as a string and call `server.stop()` in cleanup. Use text or JSON bodies.

On v0.6.4 and newer, restart the process after changing module files or package exports. Successful resolutions are cached for the life of the JS context.

Run trusted code only. The runtime has filesystem access. TypeScript uses type erasure. Run the project's separate type checker when required. Package installation supports public registry tarballs with SHA-512 integrity. Peer and optional dependency resolution, lifecycle scripts, workspaces and full Node APIs remain incomplete. On failure check stderr, the requested range, registry availability and whether the package relies on an unsupported feature.

## Change the runtime

In the bun-blood checkout, read [runtime coverage](https://github.com/jbouhier/bun-blood/blob/main/docs/runtime.md) and the Blood skill from anomalyco/blood. Run `(cd native && bun install --ignore-scripts --frozen-lockfile)` and `blood pkg fetch`. Use Blood 0.0.22. Run `blood test` during development, then `blood check`, `blood lint` and `bash tools/build.sh`. Run `bun test bench/cli.test.ts bench/packages.test.ts bench/web.test.ts bench/build.test.ts` against the build. The package tests use an ephemeral loopback registry.
