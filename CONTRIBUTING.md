# Contributing to Bloody Bun

The most useful contribution is a small example we can run. We accept bug reports and Bun compatibility reports. Feature requests and external pull requests are closed while the runtime and Blood evolve.

## Before filing

1. Search [existing issues](https://github.com/notacatco/bloody-bun/issues?q=is%3Aissue) and check [runtime coverage](https://github.com/notacatco/bloody-bun/blob/main/docs/runtime.md).
2. Reproduce on the [latest release](https://github.com/notacatco/bloody-bun/releases/latest) or `main`. These are the two versions we support. For source builds, use the Blood version pinned in [mise.toml](https://github.com/notacatco/bloody-bun/blob/main/mise.toml).
3. Reduce the case to the smallest runnable example. Remove credentials, personal data and private URLs.

## Where to report

- [Bug](https://github.com/notacatco/bloody-bun/issues/new?template=bug.yml) for crashes, build failures, installation problems or incorrect behavior. Include exact commands and the first error.
- [Bun compatibility gap](https://github.com/notacatco/bloody-bun/issues/new?template=compatibility.yml) when the same example works in Bun and fails or behaves differently in bbun. Include both outputs and versions.
- [Blood compiler issue](https://github.com/anomalyco/blood/issues/new/choose) if you can reproduce it in a standalone Blood program. If the failure only happens in bbun, file it here.
- [Private security report](SECURITY.md) for suspected vulnerabilities.

Only repository collaborators can open pull requests. If you have a fix, include a brief explanation in the issue.
