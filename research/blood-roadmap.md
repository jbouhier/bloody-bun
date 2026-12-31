# What to build in Bloody Bun and what to leave to Blood

30 December 2026 · [Blood v0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) · GitHub snapshot through #12837

**Start with upload memory. Prepare proxy compatibility tests next.** Blood owns the transport. We own the JavaScript behavior, npm workflow and cost of passing data between them.

## Two experiments

1. **Measure peak memory on large POSTs.** [Blood #10682](https://github.com/anomalyco/blood/issues/10682) reports a copy inside the high-level client. Bloody Bun calls a [lower-level API that takes ownership](https://github.com/anomalyco/blood/blob/v0.0.28/pkg/http/h1/outbound_reactor.blood#L474-L480). Our [fetch driver](../bbun/src/fetch_reactor.blood#L110-L123) clones the request and keeps the original for a possible retry. Benchmark 1, 4 and 8 MiB POSTs to a slow loopback receiver at concurrency 1 and 8. Compare peak RSS and elapsed time with a prototype that moves requests ineligible for retry. Force a stale pooled connection and count requests at the receiver. Require identical payloads, zero repeated writes and unchanged GET recovery. The savings are unmeasured. [Merged #2697](https://github.com/anomalyco/blood/pull/2697) addressed PUT retries. [Merged #11212](https://github.com/anomalyco/blood/pull/11212) covered response buffers.
2. **Test installs behind a corporate proxy.** A [PaperMC developer](https://github.com/anomalyco/blood/issues/495#issuecomment-8207622935) describes relying on curl for proxy support. Use a local registry, proxy and request log. Compare Bun and bbun for registry metadata, archive downloads and fetch with HTTPS_PROXY and NO_PROXY. Verify bypass, redirect behavior and where proxy credentials go. Test [npm](../bbun/src/npm.blood#L70-L104) and [fetch](../bbun/src/fetch_reactor.blood) separately. They use different Blood APIs. Validate demand with a bbun user before committing to full support.

## Decisions for the next Blood upgrade

| Area | Upstream evidence | Decision |
| --- | --- | --- |
| HTTP and SOCKS proxies | [#495](https://github.com/anomalyco/blood/issues/495) has 1 vote. Kit Langton's [draft #1637](https://github.com/anomalyco/blood/pull/1637) covers parsing and encoding. The author explicitly leaves client and pool integration for a follow-up. | Reuse the codec once released. Check both client paths before advertising support. |
| Client certificates | [#1694](https://github.com/anomalyco/blood/issues/1694) has 2 votes. The [original PR author](https://github.com/anomalyco/blood/pull/3141#issuecomment-8050904004) split the work. [Review of #4854](https://github.com/anomalyco/blood/pull/4854#pullrequestreview-6506659470) requested changes. The [author responded](https://github.com/anomalyco/blood/pull/4854#issuecomment-8076192071). [#4852](https://github.com/anomalyco/blood/pull/4852) remains open. | Wait for a release and verify the AWS-LC provider and HTTP client expose identity selection. Today's [custom CA option](../docs/runtime.md) covers server trust only. |
| Windows SQLite WAL | [Kit queued roadmap review](https://github.com/anomalyco/blood/issues/1423#issuecomment-7981469060). A [second report](https://github.com/anomalyco/blood/issues/1423#issuecomment-8213183773) covers crash recovery. Zero votes. | Keep locking upstream. Add a Windows fixture with a long-lived writer and a separate CLI reader. Track recovery separately. |
| TLS session reuse | [Kit queued design review](https://github.com/anomalyco/blood/issues/1505#issuecomment-7982603545). | Measure cold versus pooled requests. Revisit after provider support ships. |
| Server trap isolation | [Kit is assessing feasibility](https://github.com/anomalyco/blood/issues/960#issuecomment-7976992325). | Test that a thrown JS handler error leaves the next request working. A native runtime trap needs a separate process-level test. |
| JavaScript runtime | [#12221](https://github.com/anomalyco/blood/issues/12221) proposes confined scripting. [#12205](https://github.com/anomalyco/blood/issues/12205) proposes compiling Blood to JS. Neither has a discussion reply. | Keep investing in Bun compatibility for trusted scripts. Neither proposal covers running npm projects with Bun APIs. |
| Native providers | [#12067](https://github.com/anomalyco/blood/pull/12067) merged. [The current checkout](../docs/runtime.md#native-providers) already uses AWS-LC. | Keep the existing provider checks on upgrades. |

## How much weight to give votes

The top open requests concern compiler distribution and language features. [Nix already has an external implementation](https://github.com/anomalyco/blood/issues/133#issuecomment-8057653557). A small installation smoke test would be enough to explore that channel. No issue or PR title, body or retrieved conversation comment mentioned bbun, Bloody Bun or bun-blood by name.

Scanned 5,767 issues and 7,047 PRs across all states via GitHub's API. Of the PRs, 6,490 merged, 332 were open and 225 closed without merging. Ranked by thumbs-up on the opening post. Only 188 items received any, and every PR had at most one. Searched 4,486 public conversation comments and read relevant threads and selected reviews. GitHub counted one additional comment on #6082 that the API did not return. Coverage excludes a full review of diffs and inline comments.

### Open requests with at least two thumbs-up

- 14 · [#133](https://github.com/anomalyco/blood/issues/133) Add a Nix flake
- 11 · [#7968](https://github.com/anomalyco/blood/issues/7968) \[language] Bloody records: what structural typing could enable
- 8 · [#169](https://github.com/anomalyco/blood/issues/169) \[ui.desktop] System tray and menu bar icons
- 6 · [#118](https://github.com/anomalyco/blood/issues/118) Support 32-bit ARM Linux (`armv7-unknown-linux-gnueabihf`)
- 6 · [#277](https://github.com/anomalyco/blood/issues/277) Allow bootstrapping without trusting a prebuilt seed binary
- 4 · [#2743](https://github.com/anomalyco/blood/issues/2743) \[wasm] WASI Preview 2 support - wasi-cli and wasi-http worlds
- 4 · [#5959](https://github.com/anomalyco/blood/issues/5959) \[ui] Linux wgpu-native BLOOD_CC wrapper in pkg/ui/README.md is rejected for external .Blood consumers
- 4 · [#12193](https://github.com/anomalyco/blood/issues/12193) \[wasm] Native WebAssembly Component Model & WASI P1/P2/P3 support (with colourless P3 async), referencing vigoo/blood#1
- 3 · [#177](https://github.com/anomalyco/blood/issues/177) \[tls] TLS 1.2 client support
- 3 · [#229](https://github.com/anomalyco/blood/issues/229) \[compiler] pkg/ui fails to build on Linux as an external .Blood dep (-fno-gnu-inline-asm vs UI_LINUX_DEP_LIB)
- 3 · [#1442](https://github.com/anomalyco/blood/issues/1442) \[toolchain] Self-contained Windows x86-64 archive without requiring VS Build Tools or a separate LLVM install
- 3 · [#2185](https://github.com/anomalyco/blood/issues/2185) \[language/docs] Document tradeoffs of lifetime-free ownership and second-class closures
- 3 · [#2582](https://github.com/anomalyco/blood/issues/2582) Allow per-collection allocator selection for Vec
- 3 · [#2861](https://github.com/anomalyco/blood/issues/2861) \[ui] Linux: Chinese, Japanese, Korean and Hindi text is drawn as empty boxes even with fonts for it installed
- 3 · [#8245](https://github.com/anomalyco/blood/issues/8245) \[language] Generic services: `service Ui<M>`
- 2 · [#3](https://github.com/anomalyco/blood/issues/3) Please built an fast grpc server
- 2 · [#174](https://github.com/anomalyco/blood/issues/174) \[ui] Wayland: input method support (text-input-v3)
- 2 · [#178](https://github.com/anomalyco/blood/issues/178) \[http] Connect over IPv6
- 2 · [#179](https://github.com/anomalyco/blood/issues/179) Intel Mac support: is macos-x64 meant to work for desktop apps?
- 2 · [#335](https://github.com/anomalyco/blood/issues/335) \[compiler] Add an Android x86-64 target for emulators
- 2 · [#354](https://github.com/anomalyco/blood/issues/354) \[compiler] --emit staticlib for Windows and Intel Macs
- 2 · [#717](https://github.com/anomalyco/blood/issues/717) \[compiler] A local `Vec` or `Bytes` is freed after its last use, so C reads freed memory, although the guide says "at scope exit"
- 2 · [#796](https://github.com/anomalyco/blood/issues/796) \[std] Pass file descriptors over Unix sockets (SCM_RIGHTS)
- 2 · [#863](https://github.com/anomalyco/blood/issues/863) \[compiler] Allow a named `const` as a fixed array size (`\[T; KINDS]`)
- 2 · [#917](https://github.com/anomalyco/blood/issues/917) \[compiler] In `f(v, g(mut v))`, `f` sees `v` after `g` changed it
- 2 · [#1166](https://github.com/anomalyco/blood/issues/1166) \[compiler] Add `blood fmt` and share the formatter with `blood lsp`
- 2 · [#1476](https://github.com/anomalyco/blood/issues/1476) \[toolchain] Support static Linux musl target for portable single-file binaries
- 2 · [#1478](https://github.com/anomalyco/blood/issues/1478) \[verify] Opt-in static/SMT proving mode for refined types and requires/ensures contracts
- 2 · [#1547](https://github.com/anomalyco/blood/issues/1547) \[compiler] No way to put a file of the package into the program at build time
- 2 · [#1694](https://github.com/anomalyco/blood/issues/1694) \[tls] Client certificate authentication (mTLS)
- 2 · [#1754](https://github.com/anomalyco/blood/issues/1754) \[compiler] Add opt-in wasm32 multithreading behind the existing std.tasks.PoolTasks API
- 2 · [#1786](https://github.com/anomalyco/blood/issues/1786) \[perf] Release build of a 12-line program that uses `sql.sqlite` takes 1.1 GB compiler RSS and makes a 5.4 MB binary
- 2 · [#1882](https://github.com/anomalyco/blood/issues/1882) \[std] wasm32: a task that waits on a `Channel` never returns; let tasks yield to the host
- 2 · [#2186](https://github.com/anomalyco/blood/issues/2186) \[docs] Publish a 1.0 roadmap, prior-art comparison, and community design process
- 2 · [#2553](https://github.com/anomalyco/blood/issues/2553) \[ui] macOS: no way to query or follow system light/dark appearance
- 2 · [#2984](https://github.com/anomalyco/blood/issues/2984) \[wasm] Generate a WIT world and component from @export functions, for typed bindings via jco
- 2 · [#4598](https://github.com/anomalyco/blood/issues/4598) \[compiler] Support bare-metal 32-bit RISC-V targets (riscv32imac, riscv32imafc)
- 2 · [#5725](https://github.com/anomalyco/blood/issues/5725) \[ui] macOS: draw every step of a live resize, not only a relayout of the last frame (patch included)
- 2 · [#7783](https://github.com/anomalyco/blood/issues/7783) \[std] Memory that C owns can't be read as a slice: `std.ffi.Ptr` has no way from an address and a length to `\[T]`
- 2 · [#8851](https://github.com/anomalyco/blood/issues/8851) \[editors] Publish the official Blood extension to VS Code Marketplace and Open VSX
- 2 · [#10829](https://github.com/anomalyco/blood/issues/10829) \[ui] Add window maximize, minimize, restore, and state-change events
