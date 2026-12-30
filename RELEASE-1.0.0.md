# Bloody Bun 1.0.0

Version 1.0.0 defines the [1.x compatibility contract](docs/runtime.md#1x-support-policy) for trusted scripts on macOS ARM64, Linux x64 and Windows x64. It covers the documented CLI, reading existing lockfiles and the supported runtime APIs. Patch releases fix defects. Minor releases add compatible features. Breaking changes require a major release, except when a security fix must reject unsafe input.

## Changes since 0.9.1

- Blood 0.0.28. The CLI selects the AWS-LC providers for TLS 1.3 and supported crypto operations. Password hashing retains its Argon2 parameters and uses the bundled reference implementation.
- `bbun build` preserves loop declarations, labels, asynchronous imports, top-level await, CommonJS defaults and re-exports. All 15 application fixtures match the original source on Bun and bbun.
- Faster operator scanning, repeated module lookups and test files with shared dependencies. Each test file gets fresh JavaScript state.
- `bbun test` enforces deadlines. It adds deterministic timers, a per-file watchdog and resource checks. See the [runner options](docs/cli.md#deadlines-and-resource-checks).
- `bbun ci` validates a frozen lock before downloads. Add `--offline` for a restore from verified cached archives.
- `bbun doctor --json` reports the version, commit, compiler, platform and native providers. Archives include `build.json` and the native license files.
- `process.exit(code)` exits immediately with the requested status.
- Faster guarded numeric loops, numeric closures and simple function calls.
- HTTP connection pooling for up to 512 idle connections. Node HTTP agents enforce concurrency limits. Servers can read fixed-length uploads on demand.
- CommonJS module resolution, ordered Bun export conditions, Web binary string helpers and support for larger regular expression dictionaries.
- URL pathname assignments preserve trailing spaces. Package removal prunes the lock and managed tree after removing the last dependency.

## Upgrade

Download the [1.0.0 archive and checksums](https://github.com/notacatco/bloody-bun/releases/tag/v1.0.0) for your platform. Verify the archive against `SHA256SUMS.txt`, extract it and run `bbun --version`. The expected output is `1.0.0`. Existing 0.9.1 lockfiles need no migration. Review package export maps with multiple matching conditions. Declaration order now determines which matching entry loads.

For ambiguous extensionless imports, selection depends on import mode and whether the importing file is in `node_modules`. Each importer keeps its first successful resolution until the next run. Watch restarts pick up new siblings. Tests and hooks have a 5,000 ms default deadline. Set `--timeout` for a suite or pass a timeout to a single test.

## Limits

TLS and cryptographic integrations remain experimental and unaudited. Use isolated development services and disposable credentials. The server listens on IPv4 loopback. Client uploads are buffered. Server upload streaming requires Content-Length and is limited to 1 MiB. Node agents share the fetch pool. Raw socket access and chunked request uploads remain unsupported.

The [package matrix](tests/compat/README.md) covers specific operations in 100 packages and 15 applications. TypeScript annotations are erased without type checking. Review the [runtime boundaries](docs/runtime.md#boundaries) and [package manager limits](docs/packages.md) before upgrading.
