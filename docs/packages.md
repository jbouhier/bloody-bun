# Package manager

Run commands in the folder containing package.json. The project uses the public npm registry by default.

| Command | Behavior |
| --- | --- |
| `bbun install` | Restore dependencies and devDependencies. Reuse locked versions whose requested ranges match. |
| `bbun ci` or `bbun install --frozen-lockfile` | Validate the entire reachable graph before staging or downloading. Fetch missing archives if needed. Keep bbun.lock unchanged. |
| `bbun install --offline` | Use locked metadata and verified cached archives only. A missing pin, missing archive or corrupt cache entry fails the install. |
| `bbun add foo bar@1.2.3` | Resolve foo using the latest tag, save a caret range and pin bar. Creates a manifest when missing. |
| `bbun add -D @scope/tool` | Add a development dependency. |
| `bbun update [name ...]` | Refresh all versions or named direct dependencies within the declared ranges. Exact versions stay pinned. |
| `bbun remove foo bar` | Edit the manifest and prune unreachable packages. |

Use `bbun ci --offline` for a frozen, cache-only restore. Both commands read bbun.lock. A frozen install requires a lock even for an empty project. It rejects missing, stale or extra pins and registry or digest mismatches. An online `bbun ci` can populate a clean cache.

Commit package.json and bbun.lock. The lock records requested ranges, resolved versions, dependencies, URLs and SHA-512 integrity. Changing the registry requires resolving fresh pins. Set `registry` under `[install]` in [bunfig.toml](cli.md#project-configuration) to an HTTPS registry URL. Set `BBUN_REGISTRY` to an HTTPS origin without a trailing slash to override it. The [registry client](../bbun/src/npm.blood) verifies SHA-512 before [extracting each archive](../bbun/src/archive.blood) in Blood.

Commands stage changes in .bbun-stage. Removing the last direct dependency deletes empty dependency fields, bbun.lock and the managed node_modules directory. Other installs and edits build a replacement tree. Verified archives are cached in `~/Library/Caches/bbun` on macOS, `~/.cache/bbun` on Linux or `%LOCALAPPDATA%\bbun` on Windows. On success the CLI replaces the managed node_modules tree, including any manual changes inside it. It moves an existing unmanaged tree into .bbun-backup-* and prints the backup location. On an interrupted install inspect .bbun-stage before recovery. The CLI creates the staging directory exclusively to prevent simultaneous installs.

The resolver supports registry tags, exact versions, common caret, tilde and wildcard ranges, comparator lists and unions. It hoists packages and nests conflicting versions. Its semantics differ from npm on some ranges and cycles. Lifecycle scripts stay disabled. Peer and optional dependency resolution, git and local dependencies, workspaces, package binary links, private registry credentials and npm aliases are outside this release.

Archives must use SHA-512, originate from the configured registry and contain ordinary files under one root. Downloads are capped at 64 MiB and unpacked contents at 256 MiB per archive.

## Staging and durability

Package commands create private staging files exclusively and check writes and closes before publishing. By default the CLI uses ordered writes for package.json. The lockfile and ownership marker use buffered writes. An unchanged lockfile stays in place. A sudden power loss can lose recent buffered data. Set `BBUN_SYNC=stable` to request full device flushes for each staged manifest, lockfile and ownership marker. This costs more and does not guarantee atomic recovery of the whole project after power loss.
