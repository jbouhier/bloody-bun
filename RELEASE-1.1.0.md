# Bloody Bun 1.1.0

You can now stream uploads with `node:http` and `node:https`, bundle deep ES module graphs in dependency order and run more npm packages unchanged. Existing 1.0.0 lockfiles work without migration.

## Changes since 1.0.0

- **HTTP uploads.** Send a body in chunks with `request.write()`. When it returns `false`, wait for `drain` before writing more. The Node server accepts both chunked and fixed-length uploads up to 1 MiB on IPv4 loopback.
- **HTTPS verification.** Small, explicit certificate bundles can contain two self-issued leaves with the same subject, in either order. If local certificate verification rejects the first leaf, bbun can try another before sending the request. Every attempt checks the URL hostname.
- **npm compatibility.** The test matrix grew from 100 to 207 package operations and from 15 to 30 applications. New coverage includes Chalk colors, glob paths, HTTP errors and cookie signing. Each probe covers a specific operation.
- **Node APIs.** CommonJS reads getters on `module.exports`. The runtime adds `path.posix`, `Error.captureStackTrace`, SHA-256 HMAC and `timingSafeEqual` for equal-length byte views.
- **Bundling.** Deep synchronous ES module bundles evaluate dependencies before their importers, preserving initialization order.
- **Runtime and installation.** Windows distributes large HTTP bursts across two workers. Common fetch calls allocate fewer temporary objects. Package edits replace the managed manifest in one rename.

## Upgrade

Download the archive for macOS ARM64, Linux x64 or Windows x64 and verify it against `SHA256SUMS.txt`. Extract the archive and run `bbun --version`. Expect `1.1.0`. Run `bbun doctor --json` to check the build against the bundled `build.json`.

## Limits

Use trusted scripts. TLS and cryptographic integrations remain experimental and unaudited. Alternate certificate ordering applies to explicit bundles of up to 16 anchors, with at most three extra connections. HMAC supports SHA-256 and buffers up to 256 MiB per operation. Structured stack frames omit line and column numbers.

See the [1.x support policy](https://notacatco.github.io/bloody-bun/docs/compatibility/#1x-support-policy) and the [compatibility matrix](https://github.com/notacatco/bloody-bun/blob/v1.1.0/tests/compat/matrix.md).
