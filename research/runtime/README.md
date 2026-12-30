# What Bloody Bun can borrow from Go, Rust, Kotlin and V

This is the original investigation at `24d829b`. See the [implementation and release checks](candidate.md) for the Blood 0.0.28 candidate.

30 December 2026 · bbun `24d829b` · [Measurements and reproduction](measurements.md) · [Loop prototype](loop.patch) · [Scanner prototype](scanner.patch) · [Compatibility probes](probes.py)

**I’d target short TypeScript tools and test suites first.** All 15 app fixtures ran from source and bbun beat Bun on 10 of them on this Mac. After `bbun build`, only 7 produced the expected output on both engines. One small change to loop emission raised that to 11. The biggest adoption risk is a command that exits successfully with the wrong result. I reproduced that in both `bbun test` and `bbun build`.

| Priority | Change | Why it earns its place | First acceptance test |
| --- | --- | --- | --- |
| 1 | Enforce test deadlines | A failed test can show green | 50 ms of async work with a 5 ms limit exits 1 |
| 2 | Fix bundle output and file selection | Four apps share a loop bug. A default import can become `undefined` | Retain the 11 passing bundles. The two-file example below prints 42 in source and bundle |
| 3 | Replace the operator scan | A small isolated patch saved 21 ms on the Hono app | Reproduce on Linux and Windows and retain JS conformance |
| 4 | Trial Blood 0.0.28 providers in a separate build | Covers TLS client, server and selected crypto operations on all three targets | Run the same trust, cancellation and password fixtures on both backends |
| 5 | Add frozen installs and a release compatibility report | Teams need repeatable installs and visible changes | Reject a stale lock before changing the project or contacting the registry |

The first three can proceed on the pinned compiler. Keep the provider migration in its own change so a compiler upgrade cannot obscure performance or compatibility regressions.

## 1. Test deadlines and deterministic time

This complete `deadline.test.ts` failed on Bun 1.5.0 and passed on bbun. [Bun specifies a 5,000 ms default and supports per-test overrides](https://bun.com/docs/test/runtime-behavior). The [bbun registration path](../../bbun/src/testing.blood#L158) takes the name and callback. The stored case has no timeout.

```ts
import { test, expect } from "bun:test"

test("deadline", async () => {
  await Bun.sleep(50)
  expect(1).toBe(1)
}, 5)
```

- **Rust and nextest.** [Nextest](https://nexte.st/docs/features/slow-tests/) separates slow-test reporting from termination. Store a real monotonic deadline per case, cap waits in [the event loop](../../bbun/src/timers.blood#L84), and label the failing case. A timer in the same queue cannot interrupt a synchronous loop. Use a parent process as a last resort for a wedged file. Preserve bbun’s per-file setup, teardown and test selection. Check the following file still runs.
- **Kotlin and Go.** [Kotlin’s test scheduler](https://kotlinlang.org/api/kotlinx.coroutines/kotlinx-coroutines-test/kotlinx.coroutines.test/-test-coroutine-scheduler/) separates running ready tasks from advancing time. [Go’s synctest](https://pkg.go.dev/testing/synctest) advances virtual time when all participating work is blocked and distinguishes external I/O. Blood 0.0.22 already offers `std.sys.Clock.Test` with `advance` and `reading`. Verify with `blood map 'std.sys.*Clock*' --docs`. Start with isolated [timer queue](../../bbun/src/timer_queue.blood) tests. Tick 9 ms, assert zero callbacks, tick 1 ms, assert one. Check FIFO ties, cancellation, nested timers and promise jobs. The queue uses zero for ready jobs and the test clock starts at zero. Cover that boundary explicitly.
- **Bun and Deno.** [Bun’s fake timer API](https://bun.com/docs/test/dates-times) is the JS contract. The [probe](probes.py) already fails at `import { jest }`. Keep the runner’s watchdog on real time even when JS time is frozen. Borrow [Deno’s opt-in resource checks](https://docs.deno.com/runtime/test/sanitizers/) for timers, unread fetch bodies and pending jobs. Compare resources owned by each case before and after teardown. Exclude pooled sockets and suite fixtures. A canceled request can still be awaiting its [final worker reply](../../bbun/src/fetch_abort.blood).

**Tested locally.** The [virtual clock experiment](measurements.md#virtual-clock-experiment) passed against the current queue. At 9 ms the interval was still pending. At 10 ms it was due, rearmed for 20 ms and canceled cleanly. This uses the entrypoint injection pattern from Dax’s post on the current compiler.

**Release gate.** Run the same deadline, rejection, teardown and timer cases against Bun and bbun. Compare exit status, case identity, callback order and whether the next case runs. Wall-clock durations will vary.

## 2. Make the bundle match the source

I ran every [app fixture](../../tools/test-compat.py) as source on both engines, built each with both bundlers, then ran both outputs on both engines. Bun running the original source supplied the expected stdout. This extends the approach in [the existing bundler tests](../../tests/src/build_tests.blood) to the package matrix.

| Output | Correct on Bun | Correct on bbun |
| --- | ---: | ---: |
| Source | 15/15 | 15/15 |
| Bun build targeting Bun | 15/15 | 13/15 |
| [bbun build](bundles.csv) | 7/15 | 7/15 |
| [bbun build with the loop change](loop.csv) | 11/15 | 11/15 |

The [emitter](../../bbun/src/bundle.blood#L212) separates statements with semicolons. Inside a `for` initializer it turned `let i=0, n=4` into two declarations separated by a semicolon. Both engines rejected the resulting JavaScript. The [loop patch](loop.patch) emits one declaration with comma-separated bindings in that position. Config merge, contact cleanup, legacy redirects and HTML report then passed on both engines. All six existing build tests and nine focused examples passed locally.

**Four failures remain.** The stream fixture exits successfully with a promise in the output because [emission drops await](../../bbun/src/bundle.blood#L239). Preserve async execution through the module factory or reject unsupported forms explicitly. The invoice bundle tries to define `clone` twice during re-export. Checkout stops at an unsupported label. The Hono build fails when Nano ID requests the bare `crypto` builtin. Resolving that import belongs to the JS module adapter, independent of the native TLS provider. Bun-built Hono and CLI bundles also fail on bbun, a separate runtime interoperability question.

### Resolve the same file and return the same export

The current [115 required checks](../../tests/compat/README.md) passed on a clean Bun install. An additional [matrix](measurements.md#compatibility-probes) deliberately placed two files with different extensions at the same basename. Source execution disagreed with Bun in **43 of 72 local cases and 22 of 72 cases inside `node_modules`**. These are targeted ambiguity tests. They give no estimate of the percentage of npm packages affected.

For `./pick` with both `pick.js` and `pick.ts`, Bun selected TypeScript locally and JavaScript inside a dependency. bbun picked JavaScript in both places. [Bun’s resolver](https://bun.com/docs/runtime/module-resolution) uses location and import mode. [bbun’s resolver](../../bbun/src/modules.blood#L111) has one extension list. Pass both facts through `resolve_local` and `read_module`, including lookup-only calls in [node:module](../../bbun/src/node_module.blood). Preserve exact paths and package export conditions. The [observed order](measurements.md#compatibility-probes) gives regression cases for all four contexts.

There is also an independent bundler issue. Two files reproduce it with explicit extensions.

```js
// answer.cjs
module.exports = 42

// main.mjs
import answer from "./answer.cjs"
console.log(answer)
```

Both runtimes print `42` directly. After `bbun build main.mjs --outfile out.js`, both print `undefined` from `out.js`. Bun’s bundle prints `42`. [Graph.emit](../../bbun/src/bundle.blood#L33) reads `.default` from the number returned by the bundled factory. Carry the module format into emission and apply the [CommonJS default import rule](https://bun.com/docs/runtime/module-resolution). Include functions, objects with their own `default` key, explicit ES defaults, reassignments and cycles. [esbuild’s interop examples](https://esbuild.github.io/content-types/#default-interop) explain why guessing from the value alone can break real modules.

### Where caching helps

[Bootsnap](https://github.com/rails/bootsnap) separates finding files from caching compiled code. [esbuild](https://esbuild.github.io/api/#rebuild) retains unchanged syntax trees across rebuilds. Use the distinction here.

- **Repeated requests.** One tiny file required 1,001 times yielded one parse in every variation. Explicit filenames took 4.55 ms per process, extensionless requests 17.78 ms and package names 30.58 ms. [Vm.load](../../bbun/src/modules.blood#L287) resolves and reads the latter two before checking the record. Try a per-VM positive mapping from importer, mode and specifier to the winning path. Read the live module record on every hit. Preserve [failed-load retries and reassigned exports](../../tests/src/cli_tests.blood#L619). Keep mutable `Module.paths` and custom lookup options outside that first cache.
- **File changes.** Today bbun deliberately lets a newly created sibling win. I loaded `pick.json` through `./pick`, created `pick.js` and loaded `./pick` again. Bun kept the first result. bbun switched. Fresh processes agreed on the new file. Matching Bun would change observable bbun behavior. Make that decision explicit and cover it in [watch mode](../../bbun/src/watching.blood). For a persistent watcher, track [directories as well as file contents](https://esbuild.github.io/plugins/#on-resolve-results), including paths searched outside the entry directory.
- **First execution.** Lookup and reads took only 4.3% of the instrumented Hono run. A resolution cache alone leaves the bulk of that cost intact. For repeated test files, first measure shared dependency bytes and try immutable parse-tree reuse across fresh VMs. Keep scopes, exports and heap objects private. Key by source contents, language mode and parse options. [Node’s compile cache](https://nodejs.org/api/module.html#module-compile-cache) documents the first-load cost of persisting artifacts. Measure cold, warm and edited runs before adding disk writes.

## 3. The scanner experiment

[V’s profiler](https://docs.vlang.io/tools.html#profiling) reports call counts and time separately. I used a [counter build](loader.patch) to distinguish repeated resolution from parsing. Tokenization and parsing accounted for 38.1% of the instrumented Hono run and 39.7% of invoice. Loading `hono` alone was faster on bbun. The full [fixture](../../tests/compat/smoke.cjs) also initializes Zod, semver, Nano ID and picocolors.

[Go’s scanner](https://go.dev/src/go/scanner/scanner.go) dispatches on the current character and inspects relevant lookahead. [Rust’s lexer](https://doc.rust-lang.org/nightly/nightly-rustc/src/rustc_lexer/lib.rs.html) recognizes punctuation directly and produces compact tokens. [bbun](../../bbun/src/parser.blood#L244) scans a list of operators even for commonplace punctuation like parentheses. The [prototype](scanner.patch) branches on the first byte and checks the few valid continuations. It preserves the decimal exception for `?.` and the longest match for shifts.

| Fresh process, median | Baseline | Prototype | Time saved | Faster pairs |
| --- | ---: | ---: | ---: | ---: |
| Hono API fixture | 122.05 ms | 101.00 ms | 17.2% | 100/100 |
| TypeScript invoice | 77.91 ms | 65.08 ms | 16.5% | 100/100 |
| CommonJS load of Zod | 83.34 ms | 65.21 ms | 21.7% | 100/100 |
| Contact cleanup | 56.33 ms | 51.46 ms | 8.6% | 100/100 |
| Print 42 | 3.55 ms | 3.58 ms | −0.8% | 46/100 |

The scanner passed [103,970 Test262 scenarios](measurements.md#scanner-verification) on macOS ARM64. The prototype still trails Bun on the heavy apps. The runtime in this checkout is unchanged. [All cases, p95 and raw samples](measurements.md) include the controls and small regressions.

**Next experiment.** [Rust separates token kinds and lengths from identifier interning](https://rustc-dev-guide.rust-lang.org/the-parser.html). Measure allocations from `Token.word` and [tree registration](../../bbun/src/values.blood#L164) with `blood profile bbun.main --alloc`. Try spans for unescaped identifiers while retaining decoded literal values. Use the existing parser for early errors. [V8’s preparser](https://v8.dev/blog/preparser) shows how much scope handling lazy parsing requires. Let allocation profiles justify that extra complexity.

## 4. What the AWS-LC post changes

[Dax’s post](https://x.com/thdxr/status/2138082413150626211) and [code example](https://pbs.twimg.com/media/Hav-n8AXgAAjPIM.jpg?name=orig) select two provider pairs at the application entrypoint. [Blood 0.0.27](https://github.com/anomalyco/blood/releases/tag/v0.0.27) introduced explicit service requirements. [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) shipped AWS-LC plus reference Argon2 and TLS 1.3 client and server support for all three bbun targets. [rustls](https://docs.rs/rustls/latest/rustls/crypto/struct.CryptoProvider.html) gives applications similar ownership of provider selection.

This repo pins [0.0.22](../../mise.toml). The [entrypoint](../../bbun/src/main.blood#L261) already supplies host, task and HTTP services. Only code that requests the new services follows the new provider. Direct `std.crypto` calls stay direct. Blood labels the bindings unaudited and advises against production use. The migration below is source research. It has not been built here.

| Path | Work to verify |
| --- | --- |
| [Registry](../../bbun/src/npm.blood), [fetch](../../bbun/src/fetch_reactor.blood), [Postgres and Redis workers](../../bbun/src/client_io.blood) | Propagate `tls.Tls` through the runtime, fetch and worker requirements. Postgres SCRAM also needs `crypto.Crypto`. Verify custom CA isolation, aborts, pool reuse and connection cleanup. |
| [HTTPS listener](../../bbun/src/https.blood) and [handshakes](../../bbun/src/reactor_tls.blood) | Replace the direct `tls.TlsServer` lifecycle with the [service’s server lifecycle](https://github.com/anomalyco/blood/blob/v0.0.28/pkg/tls/service.blood). Check close while accepted clients still exist. |
| [Passwords](../../bbun/src/password.blood) | Route Argon2 through the [crypto service](https://github.com/anomalyco/blood/blob/v0.0.28/pkg/crypto/README.md) on both sync and worker paths. Preserve bbun’s 65,536 KiB, 2 passes and 1 lane. Blood’s default is 3 passes and 4 lanes. Preserve verification limits and verify existing records. |
| [bcrypt](../../bbun/src/bcrypt.blood), [MySQL](../../bbun/src/mysql.blood), [archive integrity](../../bbun/src/npm.blood#L94) | Track separately. Local bcrypt, direct MySQL authentication hashes and archive SHA-512 remain outside the provider swap. MySQL’s [TLS transport](../../bbun/src/mysql_tls.blood) is a separate path. |

**Trial order**

1. In a separate build refresh [mise](../../mise.lock), [Blood packages](../../package.lock), [workspace grants](../../workspace.blood) and the [SQLite preparation step](../../tools/prepare-sqlite.py). Establish a 0.0.28 comparison build with the pure Blood providers first. This isolates compiler and package drift.
2. Add explicit FFI approval on the [crypto](https://github.com/anomalyco/blood/blob/v0.0.28/pkg/crypto/awslc/README.md) and [TLS](https://github.com/anomalyco/blood/blob/v0.0.28/pkg/tls/awslc/README.md) dependency edges. Supply `crypto.awslc.Sys`, `crypto.awslc.Live`, `tls.awslc.Sys` and `tls.awslc.Live` at the root. Retain explicit test providers. The native TLS backend uses its own randomness, so deterministic clock tests and live handshakes need distinct fixtures.
3. Compare [TLS validation](../../tests/src/tls_fetch_tests.blood), [local HTTPS](../../tools/test-web.py), [password interop](../../tests/src/hash_tests.blood), database connections, binary size, startup, RSS and pooled p95 on each OS. Require an explicit error if a selected backend cannot serve an operation. Record the provider in release metadata.

## 5. Make regressions cheap to spot

| Borrow | Smallest useful version for bbun |
| --- | --- |
| [Cargo lock and network controls](https://doc.rust-lang.org/cargo/commands/cargo-fetch.html) and [Bun CI](https://bun.com/docs/pm/cli/install) | `bbun install --frozen-lockfile` currently reports an invalid argument. Add `bbun ci` as the Bun-compatible alias. Validate the entire reachable lock graph before [materializing](../../bbun/src/install.blood). Separately offer offline cache reads. Cargo’s `--frozen` combines two policies. A valid Bun frozen install may still download archives. Use the [local registry](../../tests/src/packages_tests.blood) to check request counts and unchanged project bytes. |
| [Kotlin API baselines](https://kotlinlang.org/docs/gradle-binary-compatibility-validation.html) and [Cargo JSON messages](https://doc.rust-lang.org/cargo/reference/external-tools.html) | Adapt the baseline idea to the [proposed 1.x contract](../../docs/runtime.md#proposed-1x-support-policy). Record stable behavior, including exit codes, output, thrown error kinds and lockfile readability. Compare the previous bbun release and pinned Bun independently. Flag newly broken, fixed and intentionally changed cases. Keep one JSON record per case and require review to update the baseline. |
| [V doctor and unsafe-report](https://docs.vlang.io/tools.html) | Add a local `bbun doctor --json` that prints build revision, platform, architecture, compiler and provider names. Feed the [issue form](../../.github/ISSUE_TEMPLATE/compatibility.yml). Separately diff native package grants and direct backend calls in CI. A source inventory can flag unexpected changes. An audit requires independent review. |
| [Go flight recorder](https://go.dev/blog/flight-recorder) | On the [512-request test](../../.github/workflows/engine.yml), keep a bounded trace of queue wait, DNS, connect, headers, body completion, cancellation and release. Dump the last events on a p95 failure or leak. Use IDs and durations only. Measure overhead with tracing off and on. |
| [Go regression corpora](https://go.dev/doc/security/fuzz/) and [Blood property tests](https://github.com/anomalyco/blood) | Generate small valid graphs varying extension, parent, import mode and condition order. Minimize a disagreement into a fixture in [tests/fuzz](../../tests/fuzz/README.md). Pin the expected result after review. Keep the fixed suite fast and deterministic. |

**The first release metric I’d add** is the number of apps whose bbun bundle matches the source on both engines, beside their startup medians. Start with the seven passing apps, require each fixed case from then on and publish the remaining gaps. The next target is 15/15.
