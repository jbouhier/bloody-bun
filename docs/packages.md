# Package manager

Run commands in the folder containing package.json. Use the v0.3.0 release or newer. The project uses the public npm registry by default.

| Command | Behavior |
| --- | --- |
| `bbun install` | Restore dependencies and devDependencies. Reuse locked versions whose requested ranges match. |
| `bbun add foo bar@1.2.3` | Resolve foo using the latest tag, save a caret range and pin bar. Creates a manifest when missing. |
| `bbun add -D @scope/tool` | Add a development dependency. |
| `bbun update [name ...]` | Refresh all versions or named direct dependencies within the declared ranges. Exact versions stay pinned. |
| `bbun remove foo bar` | Edit the manifest and prune unreachable packages. |

Commit package.json and bbun.lock. The lock records requested ranges, resolved versions, dependencies, URLs and SHA-512 integrity. Changing the registry requires resolving fresh pins. Set BBUN_REGISTRY to an HTTPS origin without a trailing slash. Blood handles HTTP for loopback registries. HTTPS registries, including public npm, use the system libcurl. Both paths check the same SHA-512 digest before unpacking.

Each command builds a new tree in .bbun-stage. Verified archives are cached under ~/Library/Caches/bbun. On success the CLI replaces the managed node_modules tree, including any manual changes inside it. It moves an existing unmanaged tree into .bbun-backup-* and prints the backup location. On an interrupted install inspect .bbun-stage before recovery. An active project lock prevents simultaneous installs.

The resolver supports registry tags, exact versions, common caret, tilde and wildcard ranges, comparator lists and unions. It hoists packages and nests conflicting versions. Its semantics differ from npm on some ranges and cycles. Lifecycle scripts stay disabled. Peer and optional dependency resolution, git and local dependencies, workspaces, package binary links, private registry credentials and npm aliases are outside this release.

Archives must use SHA-512, originate from the configured registry and contain ordinary files under one root. Downloads are capped at 64 MiB and unpacked contents at 256 MiB per archive.

## Staging and durability

Package commands create private staging files exclusively and check writes and closes before publishing. The default flushes the edited package.json with a macOS storage barrier. The lockfile and ownership marker use buffered writes. An unchanged lockfile stays in place. A sudden power loss can lose recent buffered data. Set `BBUN_SYNC=stable` to request full device flushes for each staged manifest, lockfile and ownership marker. This costs more and does not guarantee atomic recovery of the whole project after power loss.
