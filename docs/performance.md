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

## Next experiments

1. **Short strings.** Time an identity callback, string conversion, UTF-16 access
   and the Blood call separately. Compare direct binding with the JS wrapper.
   Preserve coercion, exceptions, symbols and isolated surrogates. Check both
   short and long strings before keeping a change.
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
