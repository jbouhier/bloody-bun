# Bloody Bun 1.0.0

Draft release notes for review.

Version 1.0.0 defines the [1.x compatibility contract](docs/runtime.md#1x-support-policy) for trusted scripts on macOS ARM64, Linux x64 and Windows x64. It covers the documented CLI, reading existing lockfiles and the supported runtime APIs. Patch releases fix defects. Minor releases add compatible features. Breaking changes require a major release, except when a security fix must reject unsafe input.

## Changes since 0.9.1

- Faster guarded numeric loops, numeric closures and simple function calls.
- HTTP connection pooling for up to 512 idle connections. Node HTTP agents enforce concurrency limits. Servers can read fixed-length uploads on demand.
- CommonJS module resolution, ordered Bun export conditions, Web binary string helpers and support for larger regular expression dictionaries.
- URL pathname assignments preserve trailing spaces. Package removal prunes the lock and managed tree after removing the last dependency.

## Upgrade

Verify the archive against SHA256SUMS.txt, extract it and run `bbun --version`. The expected output is `1.0.0`. Existing 0.9.1 lockfiles need no migration. Review package export maps with multiple matching conditions. Declaration order now determines which matching entry loads.

## Limits

TLS and cryptographic integrations remain experimental and unaudited. Use isolated development services and disposable credentials. The server listens on IPv4 loopback. Client uploads are buffered. Server upload streaming requires Content-Length and is limited to 1 MiB. Node agents share the fetch pool. Raw socket access and chunked request uploads remain unsupported.

The [package matrix](tests/compat/README.md) covers specific operations in 100 packages and 15 applications. TypeScript annotations are erased without type checking. Review the [runtime boundaries](docs/runtime.md#boundaries) and [package manager limits](docs/packages.md) before upgrading.
