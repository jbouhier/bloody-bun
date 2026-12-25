# Where bbun spends time

A CLI launch and a hot function answer different questions. Track both. Use the
[benchmark protocol](benchmarks.md) and keep failed experiments here so we
don't repeat them.

## HTML escaping

[Bun's C++ binding](https://github.com/oven-sh/bun/blob/bun-v1.5.0/src/jsc/bindings/escapeHTML.cpp)
and [Highway routines](https://github.com/oven-sh/bun/blob/bun-v1.5.0/src/jsc/bindings/highway_strings.cpp)
can work directly with 8-bit and 16-bit strings. Bun scans for the first match,
returns unchanged strings directly, counts expansion and writes into an
exact-sized string. Its [benchmark cases](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/bench/snippets/escapeHTML.mjs)
separate short, clean, sparse and dense inputs.

Our [adapter](../src/jsc.c) exposes UTF-16 units to [Blood](../src/html.blood).
The first pass checks 16 lanes against five characters. With a match, copy whole
clean spans and append complete entities. Estimate extra capacity from the
first matching block, capped at 131,072 extra units. With three or more hits,
process up to 1,024 units before scanning again. The estimate affects allocation
and scan frequency only. A sparse prefix followed by dense input still grows
as needed. Tests cover all code units, isolated surrogates and density changes.

On the M3 Pro, scanning 64 units per step added little over 16. An exact count
with a prefilled vector penalized dense input. Blood's initialized vector and
the final JSC string copy have different costs from Bun's uninitialized output.
A scalar loop over the entire dense suffix nearly doubled UTF-16 time in a
trial. We dropped all three variants. See [raw measurements](../site/public/escape.json)
for the retained code against 2e3f5f4 and Bun.

## JavaScriptCore binding cost

Run `bun bench/bridge.ts` at v0.6.1 with the probe script from this branch.
The script copies the sources into a temporary directory, adds three callbacks
and removes the build after measurement. Each fresh process times all five
paths in rotating order with 5,000 calls per batch and one warm batch per path.
[Raw results](../bench/bridge.json) cover 100 trials after five warmups.

| Path for a ten-character plain string | Median ns/call |
| --- | ---: |
| Identity callback | 26.8 |
| Create and release a JSStringRef | 66.6 |
| Also request UTF-16 characters and length | 83.5 |
| Also call the Blood scanner | 94.9 |
| Public API | 99.1 |

These are cumulative paths in a shared loop. Subtracting medians gives only a
rough estimate of individual costs. By the time Blood receives the input, the
adapter has already incurred most of the cost. A bound charCodeAt call per
unit took 226 ns for the same short input in a separate 100-trial experiment.

## Next experiments

2. **Repeated imports.** [Jarred Sumner's postMessage analysis](https://bun.com/blog/how-we-made-postMessage-string-500x-faster)
   shows when immutable data can skip serialization and which string lifetimes
   complicate sharing. In bbun trace repeated require calls through
   [the bootstrap](../src/main.blood), [loader](../src/loader.blood) and JSC JSON
   decoding. Count loader calls and bytes before caching successful resolutions.
   Test cycles, failed evaluation, mode and parent path.
3. **Resolution and bundling.** [Bun 1.4](https://bun.com/blog/bun-v1.4)
   covers negative filesystem lookups, cloning trees, allocation and GC.
   Count filesystem calls on a deep import graph. Scope misses to a build.
   [Sumner on barrel files](https://x.com/jarredsumner/status/2021778115312464248)
   and [the 1.3.10 notes](https://bun.com/blog/release-notes/bun-v1.3.10)
   describe skipping unused re-exports. Require side-effect metadata and check
   wildcard, namespace and local export cases first.
4. **Packages.** Separate local executable lookup, metadata reads, extraction
   and linking. [Sumner's bunx comparison](https://x.com/jarredsumner/status/1606163655527059458)
   linked from [bunx docs](https://bun.com/docs/pm/bunx) is useful for installed
   executables. Measure cold downloads separately from local cache hits.
5. **VM work.** [Bun on async/await](https://x.com/bunjavascript/status/2011901977631064495)
   and [Array.from](https://x.com/bunjavascript/status/2011898707537772593)
   appear in [1.3.7](https://bun.com/blog/bun-v1.3.7). Array-like objects differ
   from Set and Map iterators. [Bun 1.5](https://bun.com/blog/bun-v1.5)
   discusses Map iteration allocations. Our set/get test cannot isolate those.
   Compare like workloads, then check [WebKit's inlining and cache analysis](https://webkit.org/blog/15249/)
   before attributing JSC differences to Blood. bbun uses the system engine.

X links were identified through Bun's embeds and docs. Technical details above
come from the linked articles and code. Direct X pages were unreadable here.
