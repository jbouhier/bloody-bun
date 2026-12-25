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

Our [adapter](../native/src/jsc.c) exposes UTF-16 units to [Blood](../src/html.blood).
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
trial. We dropped all three variants. See [v0.6.1 measurements](https://github.com/jbouhier/bloody-bun/blob/a42913f/site/public/escape.json)
for the retained code against 2e3f5f4 and Bun.

## JavaScriptCore binding cost

Run `bun bench/bridge.ts` at commit 161b6f3 to reproduce the v0.6.1 profile.
The script copies the sources into a temporary directory, adds three callbacks
and removes the build after measurement. Each fresh process times all five
paths in rotating order with 5,000 calls per batch and one warm batch per path.
[Raw results](../bench/results/bridge.json) cover 100 trials after five warmups.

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

In 0.6.2 the JS binding checks strings shorter than one SIMD block by index.
If clean, it returns the input before crossing into native code. Escaping stays
in Blood. The scanner reserves six units per input character once per scalar
chunk to cover the longest possible entity. For strings up to 32 units, reserve
the worst case immediately and skip the density estimate. The largest dense
chunk needs 6,144 free units. Sparse scans still copy clean spans directly.
Compare [100 trials per version](https://github.com/jbouhier/bloody-bun/blob/861779c/site/public/escape.json).

Against 0.6.1, the short plain median fell from 93.6 to 33.0 ns. Dense
Latin-1 and UTF-16 improved by 8.1% and 10.5%. Short markup measured 0.1 ns
slower and sparse Latin-1 measured 62.5 ns slower (both under 0.3%). Treat
those two as unresolved given the variation across runs. Bun still leads on
five of eight warm cases.

## 0.6.3

The [five-case profile](html-profile.md) separates adapter, scan and output
costs. It includes isolated and reversed trials. Use the isolated data for
per-input comparisons. The original sequence favored dense UTF-16.

## Repeated module loads

[Jarred Sumner's postMessage analysis](https://bun.com/blog/how-we-made-postMessage-string-500x-faster)
motivated measuring redundant serialization at a different boundary.
[Bun's loader](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/jsc/bindings/ModuleLoader.cpp#L842-L867)
can reuse an isolated source provider in eligible graphs. In bbun 0.6.3,
[the bootstrap](../src/main.blood) checked the module cache only after
[Blood](../src/loader.blood) resolved, read, transformed and serialized the
source and [JavaScriptCore](../native/src/jsc.c) parsed that JSON.

0.6.4 remembers successful resolutions by parent, mode and request string.
A hit reads the module record's current exports, including reassignment.
The lookup falls through if a failed evaluation evicted that record.
Bundled files already have a precomputed dependency graph and are unchanged.
The cost is one retained mapping per distinct successful request. Restart the
context after filesystem or package changes.

The [independent probe](../bench/results/module-probe.json) recorded 128 native
loader calls per fixture after priming on 0.6.3 and zero on 0.6.4. Across
four fixtures this removed 65,920 UTF-16 code units of JSON traffic.
[Timing samples](https://github.com/jbouhier/bloody-bun/blob/aace37a/site/public/modules.json) exclude the initial load and
use uninstrumented binaries. See [the procedure](benchmarks.md#repeated-module-loads).

The 0.6.4 rerun also covered unchanged HTML code. Isolated medians rose
1.6% for short markup, 0.8% for dense Latin-1 and under 0.5% for each sparse
case against the paired 0.6.3 build. The cache does not run during these
calls. Repeat before attributing these differences to the cache.

## Shared bundle dependencies

[Bun 1.4](https://bun.com/blog/bun-v1.4) discusses avoiding redundant
filesystem lookups. One concrete example is the upstream
[path-to-source index check](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/bundler/bundle_v2.rs#L2684-L2721)
before enqueueing a file from an incremental dev-server graph. bbun 0.6.4
also had a file index, but consulted it only after reading and transforming
each dependency. With 32 parents importing one TypeScript file, the same
code was transformed 32 times.

The 0.6.5 [graph builder](../src/bundle.blood) checks the index before
resolution. Local requests use normalized absolute paths. Package requests
use the parent directory, import mode and specifier to preserve nested
package versions and conditional exports. On misses the loader returns
raw source. The graph transforms a file only when visiting its unique
index. An unseen spelling can still cause a read. The cache lasts one build.

| Fixture | Parser calls before | After | Bytes parsed before | After |
| --- | ---: | ---: | ---: | ---: |
| Linear chain | 66 | 66 | 5,503 | 5,503 |
| Shared TypeScript | 99 | 68 | 37,930 | 10,774 |
| Shared package | 99 | 68 | 37,802 | 10,646 |
| Mixed aliases | 99 | 68 | 38,058 | 10,902 |

The [0.6.5 parser probe](https://github.com/jbouhier/bloody-bun/blob/1dbd7d1/bench/bundle-probe.json) counts both the initial
transform and the dependency scan of transformed code. Each shared fixture
has 34 files. Removing 31 redundant transforms cut input bytes by about 71%.
The chain has 33 files and no shared dependencies. See the
[benchmark procedure](benchmarks.md#single-file-builds).

Across [100 matched trials](https://github.com/jbouhier/bloody-bun/blob/1dbd7d1/site/public/bundles.json), the three shared
graphs saved 39.3–41.6% versus 0.6.4. The chain median rose 0.2%, with
each version faster in 50 pairs. All four 0.6.5 medians were lower than
Bun 1.5.0 on these fixtures. Both bbun versions emitted identical bytes.
The existing isolated HTML suite still trails Bun on six cases. Dense
Latin-1 and UTF-16 rose 1.1% and 1.2% versus 0.6.4. Those timings exclude
bundling and use the same HTML implementation.

## Reusing the first syntax tree

Bun's [bundler](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/bundler/bundle_v2.rs#L2035-L2052)
keeps import records alongside its input files. In bbun 0.6.5 we parsed
generated JavaScript a second time just to discover dependencies.

0.6.6 reads static import specifiers directly from the original tree while
it is still available. The scan skips whole top-level subtrees and ignores
type-only statements. It falls back to the transformed scanner for JSX,
CommonJS calls, dynamic imports, re-exports and unfamiliar statements.
The quick check can send strings or comments containing `require` down
the slower path. This trades coverage for a conservative fallback.

| Graph | Calls 0.6.5 | Calls 0.6.6 | Input bytes 0.6.5 | Input bytes 0.6.6 |
| --- | ---: | ---: | ---: | ---: |
| Linear chain | 66 | 33 | 5,503 | 1,943 |
| Shared TypeScript | 68 | 34 | 10,774 | 3,750 |
| Shared package | 68 | 34 | 10,646 | 3,686 |
| Mixed aliases | 68 | 34 | 10,902 | 3,814 |

The [instrumented builds](../bench/results/bundle-probe.json) counted one parse per
file on these four graphs. All four are static TypeScript graphs. Results
for mixed CommonJS and ESM projects can differ. The timed
[runner](../bench/bundles.ts) also compares output bytes to the previous
version and executes every generated file on Bun.

Across [100 paired trials per graph](https://github.com/jbouhier/bloody-bun/blob/04d31da/site/public/bundles.json), median
build time fell 11.3% on the chain, 17.0% on shared TypeScript and the
shared package, and 16.7% on mixed aliases. The candidate was faster
than 0.6.5 in 399 of 400 pairs. One shared TypeScript run was slower.
All four medians were lower than Bun 1.5.0.

The separate isolated HTML rerun still trails Bun on six inputs. Dense
UTF-16 rose 1.7% versus 0.6.5. Sparse Latin-1 rose 0.6%, and short markup
and dense Latin-1 rose less than 0.1%. These tests do not call the bundler.

## Short wide strings

See the [0.6.7 scanner study](html-profile.md#short-utf-16-scans-in-067)
for the 16-unit cutoff, numeric code-unit checks and rejected 32-unit
experiment. Keep these 14 diagnostics separate from the eight general
HTML tests. Cases at 16 units and above go directly to the native binding.

The [0.6.8 output study](html-profile.md#short-html-output) covers temporary
storage for escaped strings up to 32 UTF-16 units. The [output probes](html-profile.md#returning-a-js-string-in-068)
split JSString creation from wrapping the result. Both JS writers lost all six cases.

## Next experiments

1. **Resolution and bundling.** [Bun 1.4](https://bun.com/blog/bun-v1.4)
   covers negative filesystem lookups, cloning trees, allocation and GC.
   Count filesystem calls on a deep import graph. Scope misses to a build.
   [Sumner on barrel files](https://x.com/jarredsumner/status/2021778115312464248)
   and [the 1.3.10 notes](https://bun.com/blog/release-notes/bun-v1.3.10)
   describe skipping unused re-exports. Require side-effect metadata and check
   wildcard, namespace and local export cases first.
2. **Packages.** Separate local executable lookup, metadata reads, extraction
   and linking. [Sumner's bunx comparison](https://x.com/jarredsumner/status/1606163655527059458)
   linked from [bunx docs](https://bun.com/docs/pm/bunx) is useful for installed
   executables. Measure cold downloads separately from local cache hits.
3. **VM work.** [Bun on async/await](https://x.com/bunjavascript/status/2011901977631064495)
   and [Array.from](https://x.com/bunjavascript/status/2011898707537772593)
   appear in [1.3.7](https://bun.com/blog/bun-v1.3.7). Array-like objects differ
   from Set and Map iterators. [Bun 1.5](https://bun.com/blog/bun-v1.5)
   discusses Map iteration allocations. Our set/get test cannot isolate those.
   Compare like workloads, then check [WebKit's inlining and cache analysis](https://webkit.org/blog/15249/)
   before attributing JSC differences to Blood. bbun uses the system engine.

X links were identified through Bun's embeds and docs. Technical details above
come from the linked articles and code. Direct X pages were unreadable here.

## Short markup callers

The [call-site control](html-profile.md#short-markup-call-sites) compares
the Bun namespace, a plain wrapper and a detached function. Use the same
receiver for both engines. A detached call roughly halved Bun's median
and barely changed bbun's on this fixture.

## Long plain strings in 0.6.9

The [64-unit filter](html-profile.md#long-plain-scans-in-069) reduces
unsigned distances before comparing. It makes one decision per four
vectors. Earlier experiments widened the scan without this reduction.

## False positives after 0.6.9

[Twenty additional cases](html-profile.md#one-false-positive-in-a-long-string)
move a digit or equals sign through otherwise clean text. Retry the fast
filter once before entering the writer. Repeated punctuation still forces
a full exact scan, an opportunity for a cheaper exact mask.

## Exact scanning after a second candidate

The [packed scan](html-profile.md#repeated-digits-and-punctuation) clamps
UTF-16 before narrowing and tests 16 bytes at once. Keep the narrow path
out of the writer. The exhaustive test checks all 65,536 possible units.

## POSIX dirname and first module loads

Every newly evaluated module gets a directory string. In 455c6a6, getting
that string called the general path parser through the module loader.
The bridge copied two arguments to UTF-8, Blood built all five path
components, and JavaScriptCore decoded a JSON array to extract one field.

[Bun's Latin-1 path](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/runtime/node/path.rs#L217-L249)
can return a prefix of the input. [9fba849](https://github.com/jbouhier/bloody-bun/commit/9fba849)
borrows UTF-16 units from JavaScriptCore and scans backwards in Blood.
Skip trailing slashes, then find the separator before the last component.
Return its position to the binding, preserving the special double slash
at the root. The binding slices the original string and normalizes unpaired
surrogates like Bun. Lexical dirname accepts embedded NULs. File I/O still
validates paths separately.

Build 455c6a6 separately and 9fba849 in the current directory. Both report
0.6.9. Run `bun bench/dirname.ts /path/to/baseline/bbun` with the
[runner](../bench/dirname.ts) from this checkout. The [raw samples](../bench/results/dirname.json)
cover 100 paired trials on Apple M3 Pro after five discarded warmups.
Each trial rotates the order of the three executables and starts fresh
processes. Wins count pairs faster than the previous bbun.

### Directory lookup

Median ns per call. Verify against Bun, warm 1,024 calls, then time
1,024 calls cycling through four paths and consuming each result.

| Input | Bun 1.5 | 455c6a6 | 9fba849 | Wins |
|---|---:|---:|---:|---:|
| Module path | 23.2 | 2399.4 | 158.2 | 100 |
| Leaf only | 17.9 | 2416.0 | 125.0 | 100 |
| Trailing slash | 24.7 | 2363.3 | 151.9 | 100 |
| Unicode | 80.1 | 2458.5 | 189.5 | 100 |
| Long prefix | 32.1 | 3458.5 | 216.8 | 100 |

Bun leads all five. bbun reduced its own medians by 92.3% to 94.8%.
The remaining path still crosses the public JavaScriptCore string API.

### First execution of TypeScript graphs

Median ms per process, including startup, first load and output. Each
[graph](../bench/bundle-graphs.ts) is generated once and run from source.
Every process must print the expected total. The previously published
build and repeated-import tests measure different work.

| Graph | Bun 1.5 | 455c6a6 | 9fba849 | Wins |
|---|---:|---:|---:|---:|
| Linear chain | 9.848 | 8.750 | 7.993 | 98 |
| Shared TypeScript | 9.377 | 14.173 | 13.468 | 96 |
| Shared package | 9.599 | 14.941 | 14.243 | 92 |
| Mixed aliases | 9.739 | 14.775 | 13.952 | 93 |

All four medians dropped by 4.7% to 8.6%. Only the linear chain beat Bun.
The shared graphs have 32 importers in the same directory. The runtime
cache keys each resolution by importer file. Measure repeated resolution
and source conversion across distinct parents before changing cache scope.
