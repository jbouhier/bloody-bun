# Blood 0.0.28 release review

30 December 2026 · Apple M3 Pro · macOS ARM64 · Bun 1.5.0 · working tree based on `c9eb490fa8ac`

**Wait for native release checks, then ship 1.0 for the documented subset.** Run [Blood engine](../../.github/workflows/engine.yml) with benchmarks and [Native Test262](../../.github/workflows/test262.yml) on the same clean commit. Check all three archives, provider metadata, trust fixtures, 512-connection tests and the bundle matrix. A stable tag [publishes automatically](../../.github/workflows/ci.yml). The earlier three-platform Test262 run used Blood 0.0.22.

## Local evidence

| Check | Result |
| --- | --- |
| `task verify` | 69 engine, 901 integration and 4 benchmark harness tests passed. Site build, physics, links and browser smoke passed. |
| [Test262](https://github.com/tc39/test262/tree/3bdf15a6e251c469fea90cc613486b84272785a7) | 103,970 unique scenarios in 54,111 files. All passed on the final binary with three workers and no resume file. |
| [Clean installs](../../tests/compat/matrix.md) | 100/100 pinned package probes and 15/15 apps on both installers. Offline CI restored 131 packages while preserving the lock and manifest. |
| [Bundles](candidate-bundles.csv) | 7/15 initially, 11/15 with the loop patch, 15/15 now. Both bundlers, both engines and both installation trees matched Bun source output. |
| [Generated and fixed probes](../../tests/fuzz/README.md) | 391 module and timer comparisons, 100 fixed JS cases and 405 URL pathname checks passed. A watch restart switched from JSON to a new TypeScript sibling. |
| [Release contract](../../tools/test-contract.py) | 16/16 Bun cases. 15/17 unchanged from a rebuilt 0.9.1. Both reviewed differences match Bun. `process.exit(7)` now stops immediately. A trailing space in URL.pathname becomes `%20`. The old lock still installs. |
| Native services | 15/15 live client tests on both backends with disposable PostgreSQL using SCRAM, Redis and [MySQL 8.4](https://dev.mysql.com/downloads/mysql/8.4.html) over verified TLS. The two provider builds also passed eight password and TLS checks each. |
| HTTP and memory | 1,000,000 requests including 100,000 deliberate timeouts. RSS was 22.6 to 23.4 MiB at checkpoints and handles held at 95. WebSocket pressure, stream, JSON and timer checks passed. |
| macOS archive | Extracted CLI, provider metadata, installer and bad checksum rejection passed. Local executable SHA-256 is `7256599c31f3d508472338b9bb3b9bf042beac6cb8e1e85ac699d383ca1cfc05`. |

The 512-connection fixture timed out twice during repeated local network runs. A separate reproduction accepted 455 sockets before failure. Two complete runs passed after earlier connections cleared. The fixture now drains the accept queue before opening buffered readers and captures diagnostics on timeout. Three consecutive full web runs passed after this change. The cause remains unconfirmed. Keep the 512-connection check in the release rehearsal.

## Performance

In the [12 benchmark suites](../../site/src/benchmark-data.json), bbun had the lower median in 88/88 cases. Startup took **2.89 ms** versus Bun at **7.26 ms**. Most rows are HTML escaping variants. In a [separate startup comparison](candidate-bun.csv), bbun won **11/15** application fixtures. Bun was faster on Hono API, TypeScript, Checkout, Contact cleanup.

[Paired comparison with 0.9.1](candidate-vs091.csv), median milliseconds per fresh process, five warmup pairs, 30 alternating measured pairs. Negative changes mean less time. Link editor's corrected output matched Bun and differed from 0.9.1, so it has no timing comparison. The repeat probes require the same module 1,001 times and check object identity.

| Fixture | 0.9.1 | Candidate | Elapsed change |
| --- | ---: | ---: | ---: |
| Startup | 3.59 | 3.63 | +1.2% |
| Hono API | 126.83 | 97.10 | -23.4% |
| TypeScript | 79.72 | 63.72 | -20.1% |
| Contact cleanup | 55.68 | 46.50 | -16.5% |
| Load zod | 85.55 | 61.26 | -28.4% |
| Repeat exact | 4.28 | 4.23 | -1.0% |
| Repeat extensionless | 17.16 | 4.39 | -74.4% |
| Repeat package | 28.76 | 4.26 | -85.2% |

Pooled 512-wide HTTP p95 was 64.4 ms with tracing off and 63.9 ms with tracing on, over 30 batches each with a 50 ms upstream wait. The two runs are a check against the 100 ms target. The trace keeps 4,096 events and combines connection setup and response headers at the first observable reactor event.

[Provider comparison](candidate-providers.csv) used two builds of the same earlier 0.0.28 snapshot. The executable grew from 15,985,329 to 18,063,953 bytes with AWS-LC. Verified loopback TLS 1.3 requests took 0.499 ms on the reference build and 0.531 ms on AWS-LC. The [probe](providers.py) takes the median of nine new connections per process across 30 alternating pairs. This includes the client, Python server and scheduling. The [provider boundary](../../docs/runtime.md#native-providers) remains experimental. Argon2 uses the reference implementation. bcrypt, MySQL authentication hashes and npm SHA-512 retain their direct paths.

## Implementation choices

- Tests use monotonic deadlines, independent of virtual time. File isolation and resource checks are opt-in. The latter tracks timer handles individually and counts jobs, I/O and unread bodies.
- Each importer retains its first successfully loaded path. Failed loads can retry. Consecutive test files reuse unchanged syntax up to 131,072 nodes and 4 MiB of source, with a separate VM per file. Four files loading Zod took 206 ms versus 260 ms before in seven exploratory pairs.
- On the Hono fixture, cumulative allocation in Blood's profiler fell from 382.1 to 331.2 MiB after bounded preallocation and syntax cache work. A separate identifier-span prototype also allocated 331.2 MiB and raised the count from 906.1k to 907.3k. The candidate keeps the existing token representation and eager syntax checks.

## Reproduce

Run from the checkout with the pinned tools. For the optional live services use the [database fixture variables](../../docs/runtime.md#postgresql-mysql-and-redis). The application and TLS probes write CSV to stdout.

```sh
task verify
python3 tools/test-compat.py --install
python3 tools/test-contract.py --previous /path/to/bbun-0.9.1
python3 tests/fuzz/modules.py build/bin/bbun --check
python3 tools/test-web.py
python3 tools/test-web.py --profile-outbound
python3 tools/test-fetch-soak.py --requests 1000000
python3 tools/run-benchmarks.py
python3 research/runtime/measure.py build/bin/bbun --bundles
python3 research/runtime/measure.py build/bin/bbun --pairs 30
python3 research/runtime/measure.py build/bin/bbun --baseline /path/to/bbun-0.9.1 --changed-app 'Link editor'
python3 research/runtime/providers.py /path/to/reference /path/to/awslc
```

See [Test262 setup](../../bbun/README.md#test262), [release notes](../../RELEASE-1.0.0.md) and the [original investigation](README.md).
