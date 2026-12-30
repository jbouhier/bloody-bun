# Security policy

Bloody Bun 1.x supports trusted scripts on the [documented platforms](docs/runtime.md#1x-support-policy). The Blood toolchain is experimental. Blood's cryptography and TLS are experimental and unaudited. Use isolated development environments with test data and disposable credentials. Treat scripts and packages as executable code with access to your machine.

The [TLS integration review](docs/tls-review.md) lists internal regression checks and the scope proposed for independent review.

## Report a vulnerability

[Send a private report through GitHub](https://github.com/notacatco/bloody-bun/security/advisories/new). Keep vulnerability details private while we investigate.

Include the affected version or commit, OS and CPU architecture, minimal reproduction steps, and potential impact. Replace secrets and personal data with placeholders.

We support the latest release and `main` with the pinned Blood toolchain. For a vulnerability isolated to Blood, use [Blood's private reporting process](https://github.com/anomalyco/blood/security/policy).
