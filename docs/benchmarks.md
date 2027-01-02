# Reproduce the benchmarks

The [Blood harness](../bench/src/main.blood) compares Bun 1.5.0 with the
bbun interpreter built from the [engine source](../bbun/src/main.blood).
The nightly CI workflow runs all twelve suites on three native GitHub runners with the [pinned Blood compiler](../mise.toml). Choose Windows x64, Linux x64, or macOS ARM64 on the [results page](https://notacatco.github.io/bloody-bun/results/). Each platform has its own CPU, timestamp, and raw samples. Compare bbun with Bun on the same runner. Hardware and operating systems vary across runners.

Regular Pages deployments reuse the latest complete set from a successful main run. CI validates all three datasets together before deployment. The README and historical profiles below use the saved Apple M3 Pro measurements.

## Run all suites

[Build bbun](getting-started.md#install-bbun) from source. From the repository root with Python 3, Blood, Bun and tar on PATH, run the following in PowerShell or a shell. Use `python3` if needed.

```sh
python tools/run-benchmarks.py
```

The script builds the harness and sets the CPU, OS, architecture and UTC timestamp. It runs every suite, checks the reports and stages the files in `build/measurements`. Bun runs the comparison workloads and checks generated bundles.

The default run replaces the twelve data files in `site/public/` and updates
the generated site statistics and README results. To run one suite, pass `runtime`, `json-phases`, `packages`, `bundles`, `modules`,
`escape-isolated`, `escape`, `escape-reverse`, `escape-boundary`, `escape-fresh`, `escape-for` or `escape-wrapper`. After a single suite, regenerate the report.

Run `task bench:report` (or `./build/bin/bench report` with a current runner)
to regenerate `site/src/benchmark-data.json` and the README from saved samples.
Keep the generated file with the raw data so `task site:build` works without Blood.
Run `task bench:check` to test the runner and check both outputs for drift.
Neither command reruns measurements.
For individual suites, set `BENCH_CPU`, `BENCH_OS`, `BENCH_ARCH`, and `BENCH_DATE` on systems without sysctl, uname or date. Use `build/bin/bench.exe` on Windows.

## Timing protocol

The harness starts a fresh process per CLI per trial and alternates which
CLI runs first. It discards five warmup pairs and keeps all 100 measured
pairs per case.
In each raw file, the first sample array belongs to Bun and the second to
bbun. Median averages sorted values 50 and 51. P95 takes value 95. Mean
includes every retained observation.

The process timer uses Blood's monotonic clock from launch through exit
and output capture. A failed command or incorrect output stops the run.
Filesystem caches can be warm. Results describe short jobs on one machine.
Server throughput needs a separate test.

## Runtime

[Inputs and expected output](../bench/fixtures/runtime.json) · [Raw times in milliseconds](../site/public/results.json)

Five JavaScript snippets run via `-e`. Both CLIs load the same JSON benchmark, ESM and
TypeScript files, including disk reads, resolution and transpilation.
The runner checks exact stdout against the fixture on every invocation.
Startup includes printing 42 and exiting.

For a closed expression the [CLI](../bbun/src/main.blood) parses the whole
program and checks which operations it can reach. It evaluates literals,
arithmetic and selected builtins with a smaller set of globals and skips
starting I/O workers. Preloads, aliases, user functions and dynamic property
lookups select the full runtime.

## JSON profile

bbun took **2.144 ms** versus Bun’s **3.787 ms** for 25,000 records
with shuffled IDs and nested profiles. That’s 43.4% less elapsed time
on this machine. bbun won all 100 pairs overall and 96 of 100 for
serialization, the closest phase.

| Phase | bbun median | Bun median | bbun P95 | Bun P95 | bbun wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Array.from | 0.213 ms | 0.690 ms | 0.230 ms | 0.726 ms | 100/100 |
| JSON.stringify | 0.611 ms | 0.658 ms | 0.642 ms | 0.697 ms | 96/100 |
| JSON.parse | 0.943 ms | 1.909 ms | 0.987 ms | 1.975 ms | 100/100 |
| Read and verify | 0.371 ms | 0.517 ms | 0.396 ms | 0.563 ms | 100/100 |
| Total | 2.144 ms | 3.787 ms | 2.220 ms | 3.882 ms | 100/100 |

### What the timer covers

Run `./build/bin/bench json-phases` to repeat the [100 pairs](https://github.com/notacatco/bloody-bun/blob/eb1db72/site/public/json-phases.json).
Both CLIs run the same [JavaScript file](../bench/fixtures/json-phases.js).
Five calls to `Bun.nanoseconds()` mark the boundaries. Total is the median
elapsed time from the first timestamp to the last on each run.

The [generator](../bench/fixtures/generate-nested.mjs) uses xorshift32
with seed `0x1badb002` and a Fisher-Yates shuffle of IDs 0 through 24,999.
It draws 25,000 distinct mixed-case names of 8 to 16 letters and scores
from 0 through 9,999. Run `bun bench/fixtures/generate-nested.mjs` to
reproduce the [input columns](../bench/fixtures/nested-input.json).

Both CLIs load those columns before the first timestamp. Inside the timer,
`Array.from` creates 25,000 parents and 25,000 profiles, each with a
name and score. Both engines serialized the same 1,485,474 bytes.
bbun stores all 50,000 parsed objects before `JSON.parse` returns.

The loop reads every ID, follows every profile reference, adds each score
and compares every name to the corresponding input string. The checksum
weights each ID by its one-based position and adds one for each matching
name. The script verifies **3,898,291,333,121** before the final timestamp.
The runner checks the printed checksum again. Length and identity checks
follow the timer.

An [engine test](../bbun/src/eval_tests.blood) inspects every reference
and all 75,000 leaf fields before traversal. [Integration tests](../tests/src/json_tests.blood)
cover mismatches, accessors, Unicode, independent edits, reordering and
malformed JSON.

### Where the time went

The [same workload on 1ad9737](../bench/results/json-nested-before.json)
took 222.943 ms on bbun. Building the array took 65.127 ms and reading
the result took 100.766 ms. The previous compact layout handled flat rows.

The [nested layout](../bbun/src/nested_records.blood) stores parents
and children in separate arrays. Each parent holds its number and an
index into the child array. Each child owns a string and a number.
The mapper checks for dense input arrays with ordinary data properties.
The writer reuses encoded labels and writes four decimal digits at once
for common integer widths. The parser checks every delimiter, string
and integer before exposing the result.

The [loop planner](../bbun/src/numeric_loops.blood) resolves property
paths once and preserves JavaScript addition order. General code can
still mutate the objects and retain aliases. These results cover a
uniform field order, unsigned integers and unescaped names. Other shapes,
accessors and revivers can take the general paths.

The [allocation profile](../bench/results/json-nested-allocations.txt)
shows 16-byte parent slots and 32-byte child slots, excluding the array
references and string backing storage. The full process allocated 29.9 MiB
including fixture loading. To reproduce the profile, run
`blood profile bbun.main --alloc --limit 15 -- bench/fixtures/json-nested.js`.

### Full process

The [CLI benchmark](https://github.com/notacatco/bloody-bun/blob/eb1db72/site/public/results.json) includes startup, loading
the input columns, all four phases, printing the checksum and exit.
bbun won 100 of 100 pairs.

| Full process | bbun | Bun 1.5.0 |
| --- | ---: | ---: |
| Median | 7.02 ms | 14.89 ms |
| P95 | 7.31 ms | 15.30 ms |

### Earlier flat fixture

The [previous workload](https://github.com/notacatco/bloody-bun/blob/1ad9737/bench/fixtures/json-phases.js)
used indexed names and a single object per row. The
[previous results](https://github.com/notacatco/bloody-bun/blob/1ad9737/site/public/json-phases.json)
cover a smaller payload and a different verification loop.

### Earlier fixture with a constant name

The [previous workload](https://github.com/notacatco/bloody-bun/blob/3fb0872/bench/fixtures/json-phases.js)
used sequential IDs and the same name for every row. Its
[0.632 ms total](https://github.com/notacatco/bloody-bun/blob/3fb0872/site/public/json-phases.json)
covers a different amount of work. The profiles below refer to that fixture.

The [previous full traversal](https://github.com/notacatco/bloody-bun/blob/2ef2459/site/public/json-phases.json)
took 0.684 ms for this phase. We instrumented the same revision with
Blood’s monotonic clock and ran the same fixture in 105 fresh processes.
The [100 samples](../bench/results/json-read-profile.csv) after five warmups
show where time went. These independent medians exclude loop planning,
the final checksum assertion and profiling output.

| Operation | Median |
| --- | ---: |
| Reserve storage and populate field slots | 169 µs |
| Initialize 25,000 general object headers | 341 µs |
| Write array references and release source columns | 45 µs |
| Read both fields and accumulate the sum | 83 µs |

The general headers alone cost more than Bun’s entire read phase.
For fresh records with one number and one string, the
[engine](../bbun/src/record_series.blood) now allocates a contiguous
array of objects. Each object owns a number and a string slot. The objects
share keys and a prototype. Each array entry points to a distinct object.
The engine releases the input columns before the first read.

The [loop](../bbun/src/numeric_loops.blood) follows each reference,
reads the stored number, compares the stored string and adds the terms
in JavaScript order. When an object escapes to general code, the engine
copies its fields into the general layout and caches the new reference.
The engine test checks all 50,000 fields before and after conversion.

The [allocation profile](../bench/results/json-read-allocations.txt)
shows a single 781.3 KiB allocation for all 25,000 objects, 32 bytes each
including both fields. Cumulative allocations for the full script fell from
11.2 MiB to 4.6 MiB. Instrumented RSS fell from 17.3 MiB to 10.8 MiB.

### Earlier allocation work

Running the full traversal on [0a22d2e](../bench/results/json-materialized-before.json)
took 56.006 ms on bbun. The loop alone took 55.508 ms. Each iteration
resolved the same bindings and property names, converted indexes to
strings and grew object and field storage as rows became visible.

The [numeric loop planner](../bbun/src/numeric_loops.blood) now resolves
field positions once for eligible counted loops over fresh, uniform
records. The [engine](../bbun/src/record_series.blood) reserves storage
for the whole array, assigns each row its own heap identity and stores
its values in consecutive slots. The loop reads those stored values in
JavaScript addition order. Rows that have already escaped, accessors
and unsupported expressions use ordinary evaluation.

The [object layout](../bbun/src/values.blood) keeps optional state such
as accessors, private fields and function metadata separate from the
record header. The [allocation profile](../bench/results/json-materialized-allocations.txt)
compares the earlier layouts at 0a22d2e and 2ef2459. These counts predate the compact number and string layout.

| Blood profiler | Before | After |
| --- | ---: | ---: |
| Object header | 528 B | 224 B |
| Allocations | 53,600 | 3,700 |
| Cumulative allocated bytes | 43.2 MiB | 11.2 MiB |
| Instrumented process RSS | 26.8 MiB | 17.3 MiB |

To profile allocations, run the [full workload](../bench/fixtures/json-materialized.js)
with `blood profile bbun.main --alloc --limit 15 -- bench/fixtures/json-materialized.js`.
Allocation counts are rounded.

These results cover a repeated record shape. The [mapper](../bbun/src/numeric_arrays.blood)
stores one index column and constant fields. The writer reuses encoded
text across rows. The compact parser validates each integer and checks
every constant and delimiter. Other shapes and revivers use the
[general JSON paths](../bbun/src/json.blood).

## Regex profile

In the [earlier regex run](../bench/results/json-allocation-before.json), the script matched `[a-z]+-[0-9]+` globally against 50,000 repetitions
of `bun-42 blood-13 ` and checked the count of 100,000. The full-process median fell from
15.85 ms to 7.87 ms. Bun measured 10.64 ms. bbun finished first in all
100 pairs.

A one-second macOS profile of the previous engine recorded 331 samples in capture
matching and 307 in character counting. The engine scanned the input
to check UTF-16 offsets and scanned most of it again to save the
context of the last match.

The [global match loop](../bbun/src/regexp_strings.blood) uses byte
offsets for ASCII input. Simple greedy patterns can collect whole matches
directly. Groups, alternatives and lazy quantifiers use the capture
matcher. Custom exec methods still run for each attempt.

For a direct `text.match(pattern).length` read, the interpreter can count
ASCII range matches and keep the final span without building a temporary
array. It checks the RegExp prototype, flags and hooks first. A failed
match still returns `null`, so reading its length throws. Using the array
itself takes the ordinary match path.

| Median phase | Previous bbun | Optimized bbun | Bun 1.5.0 |
| --- | ---: | ---: | ---: |
| String.repeat | 0.030 ms | 0.029 ms | 0.003 ms |
| String.match | 12.080 ms | 4.284 ms | 2.287 ms |

Run `./build/bin/bbun bench/fixtures/json-regex-phases.js` to repeat the
[diagnostic](../bench/fixtures/json-regex-phases.js). The regex table
shows medians across [seven fresh processes](../bench/results/json-regex-phases.json)
after one warmup on the same Apple M3 Pro. Phase timings exclude startup
and exit. The [previous pairs](../bench/results/json-regex-before.json)
and [optimized regex pairs](../bench/results/json-allocation-before.json) include both.

## Numeric sort profile

The script builds a permutation of 50,000 numbers, sorts it with
`(a, b) => a - b` and checks that element 32,123 equals 32,123.
The [previous 100 pairs](../bench/results/sort-before.json) had a median
of 417.09 ms on bbun and 12.54 ms on Bun, including startup and exit.
In the [December 27 sort rerun](../bench/results/json-regex-before.json), bbun finished
first in all 100 pairs with the same script and machine.

| Full process | bbun 0.7.0-dev | Bun 1.5.0 |
| --- | ---: | ---: |
| Median | 7.35 ms | 13.15 ms |
| P95 | 8.20 ms | 15.00 ms |

The old merge sort invoked the JavaScript comparator 731,594 times
on this input. In a two-second macOS profile of the previous build,
973 of 1,045 samples in sort were inside the comparison routine.
Of those, 847 were in function invocation. These counts include callees.

The [engine](../bbun/src/numeric_arrays.blood) now sorts packed numbers
with Blood’s stable sort when the comparator simply returns `a - b` or
`b - a`. Equal values keep their order, including signed zeros. Arrays
with holes, accessors or NaNs and custom comparator logic use the general
path. For plain array-like sources, `Array.from` can also evaluate pure
arithmetic on the index without creating a callback frame per element.

Run `./build/bin/bbun bench/fixtures/sort-phases.js` to time the two phases.
The [diagnostic](../bench/fixtures/sort-phases.js) excludes startup and
exit. Each cell is the median of [seven fresh processes](../bench/results/sort-phases.json)
after one warmup on the same Apple M3 Pro.

| Phase | Previous bbun | Optimized bbun | Bun 1.5.0 |
| --- | ---: | ---: | ---: |
| Array.from | 34.654 ms | 0.862 ms | 0.683 ms |
| Numeric sort | 380.873 ms | 3.148 ms | 3.215 ms |

## Map profile

The [previous run](../bench/results/map-before.json) took 279.92 ms on
bbun and 11.53 ms on Bun. The script inserts 100,000 squares, checks
`m.size` on every iteration of a second loop and sums 100,000 reads.
The [December 26 rerun](../bench/results/map-after.json) used the same script
and machine. bbun finished first in all 100 pairs.

| Full process | bbun 0.7.0-dev | Bun 1.5.0 |
| --- | ---: | ---: |
| Median | 5.23 ms | 10.98 ms |
| P95 | 5.51 ms | 11.38 ms |

A two-second macOS sample of the previous build with symbols recorded
1,584 samples inside the loops. The expression dispatcher was at the top
of the stack in 367 samples and temporary value cleanup in 206. The
collection index function itself was at the top in 16. These are counts
of where the CPU was sampled, excluding time spent in callees.

To separate loop overhead from Map operations, run
`./build/bin/bbun bench/fixtures/map-phases.js`. The [diagnostic](../bench/fixtures/map-phases.js)
times four consecutive loops inside each process. Each cell shows the
median milliseconds for 100,000 iterations over seven processes after
one warmup. The [diagnostic samples](../bench/results/map-phases.json)
exclude startup and exit.

| Loop | Previous build | Direct slots and native dispatch | With numeric loop planning |
| --- | ---: | ---: | ---: |
| Sum squares | 68.84 | 67.04 | 0.63 |
| Insert squares | 123.30 | 87.89 | 1.36 |
| Read and sum, fixed bound | 109.89 | 84.67 | 0.83 |
| Read and sum, Map size bound | 149.57 | 105.40 | 1.10 |

The [Map implementation](../bbun/src/collections.blood) uses an entry's
insertion slot directly when its numeric key equals its position. It checks
the stored key on every read. Other keys use the hash index. Both paths
share the same insertion order, including after deletion and reinsertion.

The largest gain came from resolving local variables, arithmetic and
built-in methods once per [eligible numeric loop](../bbun/src/numeric_loops.blood).
Each iteration still reads the current Map size and performs the requested
operations. Custom methods, accessors and unsupported expressions use the
general interpreter. Missing or nonnumeric values resume normal evaluation
at the current iteration. Sparse keys, mixed values and callbacks can
have different costs.

## Package operations

[Runner](../bench/src/packages.blood) · [Registry](../bench/src/registry.blood) · [Raw milliseconds](../site/public/packages.json)

A loopback HTTP registry serves a package with one dependency. Both CLIs
receive the same tarballs and SHA-512 metadata. Each sample has a fresh
project, home and cache. Only the target command is timed. The runner
checks the manifest and installed versions or removal. Network traffic to
the public registry and TLS costs are excluded.

- Fresh install starts with an empty cache.
- Cached restore keeps the cache and lockfile after deleting node_modules.
- Add starts with an empty project.
- Remove checks that both packages disappear.
- Update starts with 1.0.0 and checks that a caret range upgrades to 1.1.0.

The package command includes staging, publishing and cleanup. For
`package.json` edits it waits for the [ordered write](packages.md#staging-and-durability).
On Windows a managed project can commit the staged manifest with a
single rename. An unmanaged tree still needs a backup and a rollback
copy of the old manifest.

## Single-file builds

[Graph generator and runner](../bench/src/bundles.blood) · [Raw milliseconds](../site/public/bundles.json)

Each trial builds index.ts to a fresh app.js. One graph chains 33 files.
The other three import a shared file, package or path aliases through 32
branches. After timing, the harness runs each output on Bun, verifies its
sum and checks repeated bbun builds for byte equality.

The [bundler](../bbun/src/bundle.blood) caches successful resolutions
within one build by parent directory, specifier and import mode.
On Windows it also indexes sibling names to reduce failed extension
probes. It uses the loader's extension order and falls back to ordinary
resolution for ambiguous names or failed reads.

## HTML and import improvements

In an earlier [before and after comparison](html-imports.md), bbun improved
on all 27 cases and finished ahead of Bun on 14. Short plain HTML fell from
2,488 to 22.6 ns per call. Rotating four different strings took 56.2 ns,
down from 2,881.1 ns. Bun took 36.0 ns on that workload.

This comparison rotated three binaries and used 30 measured runs per
binary for fixed inputs and imports, and 100 for changing inputs. The
[raw samples](../bench/results/html-imports.json) list Bun, the previous
bbun build and the optimized build in that order. The public two-CLI
suites below use the 100-pair protocol.

## Repeated module loads

[Runner](../bench/src/warm.blood) · [JS workload](../bench/fixtures/import.js) · [Raw nanoseconds](../site/public/modules.json)

Each process primes one CommonJS, JSON, TypeScript or dynamic ESM import,
checks the export, then times 128 requests for the same specifier. Each
request must return the original object. The per-request time includes the
loop, identity comparison and any promise await.

Exact local paths now hit the module cache before filesystem lookup.
The [loader](../bbun/src/modules.blood) reads the current exports from
the cached record. Extension searches and packages still use the resolver.

## Fresh HTML strings

Run `./build/bin/bench escape-fresh` for [100 pairs](../site/public/escape-fresh.json)
per case. The [workload](../bench/fixtures/escape-fresh.js) builds two disjoint
arrays before timing. Each [input body](../bench/fixtures/html.json) gets a
unique five-digit suffix. Warmup starts at 10000 and measurement at 20000.
Short batches contain 1,024 strings. Long batches use 10 to 24 strings.

The timer covers `fresh.map(Bun.escapeHTML)`, including dispatch and
allocation of the output representation. For dense batches of at least
four primitive strings, [bbun](../bbun/src/html.blood) checks for a
common prefix of at least 4 KiB ending on a UTF-8 boundary. It escapes
that prefix once and each suffix separately, all inside the timer. The
output array owns the results. Reading a string joins its two parts.
For these fixtures that happens during verification, after timing.
Warmup and timed batches share no escaped data.

Every output must equal the independently specified escaped body plus
its own suffix. The harness reports median batch time divided by
string count. Throughput uses original UTF-8 bytes including the suffix,
divided by elapsed time in seconds and 1,048,576.

### Fresh HTML wrapper

Run `./build/bin/bench escape-wrapper` for [100 pairs per case](../site/public/escape-wrapper.json).
The [wrapper workload](../bench/fixtures/escape-wrapper.js) changes one detail
of the plain loop. Each indexed assignment calls a JavaScript function.

```js
function escapeOne(value) {
  return Bun.escapeHTML(value);
}
```

The timer covers the wrapper loop. The interpreter can inline a single
return of the native escape call after checking the binding and argument.
That loop then uses the same indexed stores and shared prefixes as the
direct form. Both batches check each returned string. The timed inputs
are distinct from the warmup inputs.

Short plain strings started at 2,716.5 ns on bbun versus 230.7 ns
on Bun. The [first pass](https://github.com/notacatco/bloody-bun/blob/47bab86/site/public/escape-wrapper.json)
deferred UTF-16 decoding of string parameters until needed. That helped
wide plain strings most. The [second pass](https://github.com/notacatco/bloody-bun/blob/950edc5/site/public/escape-wrapper.json)
reduced work on local reads, array writes, numeric updates and native
argument dispatch. Direct JavaScript calls now transfer their argument
vector into parameter binding. The runtime still checks the method on
every call, so a getter or replacement takes effect during the loop.

Median ns per string on Apple M3 Pro. The [baseline](../bench/results/escape-wrapper-before.json)
uses `e92bc4b`. Bun 1.5.0 medians and pair counts come from the
[final run](../bench/results/escape-wrapper-after.json). All eight bbun
medians fell. Bun retained the lead on short strings and on plain and
dense Latin-1. The wrapper includes interpreter overhead, which dominates
the shortest cases.

| Input | bbun before | bbun after | Bun | bbun wins |
|---|---:|---:|---:|---:|
| short plain | 2716.5 | 1241.4 | 220.3 | 0/100 |
| short markup | 2778.4 | 1314.8 | 254.7 | 0/100 |
| Latin-1 plain | 28334.2 | 14060.8 | 9145.0 | 0/100 |
| Latin-1 sparse | 37830.8 | 16574.2 | 36869.8 | 100/100 |
| Latin-1 dense | 87993.8 | 62793.8 | 59939.6 | 24/100 |
| UTF-16 plain | 108987.0 | 18240.5 | 22262.1 | 95/100 |
| UTF-16 sparse | 123104.2 | 42849.0 | 52190.1 | 95/100 |
| UTF-16 dense | 127547.9 | 75852.1 | 101477.1 | 99/100 |

### Wrapper call results

The slowest case relative to Bun was short plain text. A function with
one parameter and a simple return can now read its argument directly
from the call vector. This saves building a local scope. The runtime
keeps the call stack and argument snapshot, resolves the receiver and
checks the method every time. Accessors and JavaScript methods use
the full frame.

Median ns per string on Apple M3 Pro, 100 pairs per case.
The [baseline](../bench/results/return-before.json) uses `afb0b50`.
Bun medians and wins use the [new run](../bench/results/return-after.json).
Short plain and markup times fell by 41% and 39%. UTF-16 plain rose 3%.

| Input | bbun before | bbun after | Bun | bbun wins |
| --- | ---: | ---: | ---: | ---: |
| short plain | 1220.4 | 714.1 | 208.2 | 0/100 |
| short markup | 1274.6 | 773.8 | 244.3 | 0/100 |
| Latin-1 plain | 13057.3 | 11393.2 | 8624.1 | 0/100 |
| Latin-1 sparse | 15734.4 | 14832.0 | 35363.3 | 100/100 |
| Latin-1 dense | 60622.9 | 60733.3 | 57964.6 | 19/100 |
| UTF-16 plain | 16286.5 | 16821.2 | 21471.3 | 99/100 |
| UTF-16 sparse | 40285.2 | 38740.9 | 50191.4 | 100/100 |
| UTF-16 dense | 78627.1 | 71222.9 | 97160.4 | 100/100 |

### Wrapper loop results

The next pass reduced the cost of numeric loop comparisons and writes
to empty array slots. Each comparison reads the current counter and
bound. After the right side runs, the store checks for inherited
descriptors, including setters installed by the callback.

Median ns per string on Apple M3 Pro, 100 pairs per case.
The [previous run](../bench/results/return-after.json) uses `7210060`.
Bun medians and bbun wins come from the [loop run](../bench/results/loop-after.json).
Short plain and short markup fell another 7.6% and 7.3%. Bun still led
on both short inputs and plain and dense Latin-1. Dense Latin-1 and
all three UTF-16 medians rose by less than 1.5% in this pass.

| Input | bbun before | bbun after | Bun | bbun wins |
| --- | ---: | ---: | ---: | ---: |
| short plain | 714.1 | 659.7 | 221.5 | 0/100 |
| short markup | 773.8 | 717.3 | 248.3 | 0/100 |
| Latin-1 plain | 11393.2 | 11105.9 | 8523.5 | 1/100 |
| Latin-1 sparse | 14832.0 | 14556.0 | 35580.7 | 100/100 |
| Latin-1 dense | 60733.3 | 61383.3 | 55606.3 | 9/100 |
| UTF-16 plain | 16821.2 | 16863.7 | 20816.0 | 100/100 |
| UTF-16 sparse | 38740.9 | 39289.1 | 50083.3 | 99/100 |
| UTF-16 dense | 71222.9 | 71622.9 | 97952.1 | 97/100 |

### Wrapper block results

A loop with one simple assignment inside braces can skip creating an
empty scope each iteration. The interpreter checks the expression once
before entering the loop. Direct eval, nested functions and suspended
expressions retain their block scopes. At this revision each string
still went through the JavaScript wrapper.

Median ns per string on Apple M3 Pro, 100 pairs per case. The
[previous run](../bench/results/loop-after.json) uses `8621d51`.
Bun medians and bbun wins come from the [block run](../bench/results/block-after.json).
Short plain and markup fell another 15% and 14%. Across all three passes,
they fell 54% and 52% from `afb0b50`. Bun still leads by 2.59× and 2.50×.

UTF-16 plain rose 14% across the separate runs. A follow-up rotated
`afb0b50`, `8621d51` and the block build on the same fixtures for three
warmups and 29 measured rounds. UTF-16 plain medians were 21,734, 21,788
and 21,783 ns respectively. The slowdown did not reproduce in that check.

| Input | bbun before | bbun after | Bun | bbun wins |
| --- | ---: | ---: | ---: | ---: |
| short plain | 659.7 | 560.1 | 216.2 | 1/100 |
| short markup | 717.3 | 616.1 | 246.7 | 0/100 |
| Latin-1 plain | 11105.9 | 11296.0 | 8873.3 | 4/100 |
| Latin-1 sparse | 14556.0 | 14553.4 | 35319.0 | 98/100 |
| Latin-1 dense | 61383.3 | 61554.1 | 58372.9 | 31/100 |
| UTF-16 plain | 16863.7 | 18545.1 | 21653.6 | 96/100 |
| UTF-16 sparse | 39289.1 | 41910.1 | 53355.5 | 94/100 |
| UTF-16 dense | 71622.9 | 72893.8 | 100687.5 | 99/100 |

### Fresh HTML for loop

Run `./build/bin/bench escape-for` for [100 pairs per case](../site/public/escape-for.json).
The [plain loop](../bench/fixtures/escape-for.js) uses the same unique inputs,
disjoint warmup and complete output checks as the mapping suite. The timer
includes a new output array and one indexed assignment per input.

```js
const outputs = new Array(strings.length);
for (let i = 0; i < strings.length; i++) {
  outputs[i] = Bun.escapeHTML(strings[i]);
}
```

The [loop planner](../bbun/src/string_loops.blood) recognizes forward
indexed string stores. It checks the native method, input elements and
destination descriptors before writing. For equal-length arrays the
planner can share an escaped prefix as described above. Other dense
batches escape each string separately. Accessors, holes in the source,
custom methods and observable writes go through the interpreter.

Short plain text had the largest initial gap at 1,722.1 ns per string
against Bun’s 174.9 ns. The [first pass](https://github.com/notacatco/bloody-bun/blob/5e46b64/site/public/escape-for.json)
brought it to 28.1 ns. Dense Latin-1 was then closest at 60,352.1 ns
against Bun’s 62,418.7 ns. Borrowing the source string until the scan
finishes and checking the maximum expansion before the dense loop cut
that median to 55,247.9 ns.

Median ns per string on Apple M3 Pro, 100 pairs per case after five
warmups. The [baseline](../bench/results/escape-for-before.json) used
the engine at `9edd554`. Bun 1.5.0 medians and pair counts are from
the [final run](../bench/results/escape-for-after.json).

| Input | bbun before | bbun after | Bun | bbun wins |
|---|---:|---:|---:|---:|
| short plain | 1722.1 | 25.6 | 176.1 | 100/100 |
| short markup | 1824.0 | 76.9 | 212.0 | 100/100 |
| Latin-1 plain | 14853.3 | 5357.6 | 6467.0 | 87/100 |
| Latin-1 sparse | 20434.9 | 9585.9 | 37372.4 | 100/100 |
| Latin-1 dense | 78372.9 | 55247.9 | 61283.3 | 90/100 |
| UTF-16 plain | 20739.6 | 9105.9 | 20033.0 | 100/100 |
| UTF-16 sparse | 49888.0 | 28532.5 | 53815.1 | 100/100 |
| UTF-16 dense | 85700.0 | 66937.5 | 107858.4 | 99/100 |

### Fresh-string results on Apple M3 Pro

The largest initial gap was plain Latin-1 at 2.04× Bun’s time. Direct
mapping cut it to 4,948.8 ns in the [first pass](https://github.com/notacatco/bloody-bun/blob/5f816d5/site/public/escape-fresh.json).
The engine checks array species and dense primitive elements first. Holes,
accessors and coercion use the general callback path. The revisions
in this table escaped each string independently.

Dense Latin-1 was then the slowest relative to Bun. Writing packed entities
and borrowing input strings reduced its median from 86,954.1 to 58,820.8 ns.
Bun took 63,691.7 ns in the final run. The Latin-1 fixtures contain ASCII.
The UTF-16 fixtures include Japanese text or emoji.

Median ns per string from 100 pairs per case. The [baseline](../bench/results/escape-fresh-before.json)
used the engine at `129581b`. Bun 1.5.0 and pair counts are from the
[final run](../bench/results/escape-fresh-after.json). Run-to-run variation
matters most for the two closest results, Latin-1 plain and dense.

| Input | bbun before | bbun after | Bun | bbun wins |
|---|---:|---:|---:|---:|
| short plain | 326.6 | 26.1 | 217.8 | 100/100 |
| short markup | 406.7 | 78.4 | 258.9 | 100/100 |
| Latin-1 plain | 14345.5 | 6064.2 | 7156.3 | 77/100 |
| Latin-1 sparse | 19932.3 | 11618.5 | 38871.1 | 100/100 |
| Latin-1 dense | 101618.8 | 58820.8 | 63691.7 | 74/100 |
| UTF-16 plain | 18842.9 | 9309.0 | 21842.0 | 99/100 |
| UTF-16 sparse | 50644.5 | 33950.5 | 68645.8 | 97/100 |
| UTF-16 dense | 117514.6 | 71191.6 | 115289.6 | 96/100 |

## Warm HTML calls

[JS workload](../bench/fixtures/escape.js) · [Inputs](../bench/fixtures/html.json) · [Short strings](../bench/fixtures/boundary.json)

The script checks the escaped string against the fixture, warms one batch,
then times one batch with Bun.nanoseconds(). Both batches must produce the
same checksum. Nanoseconds per call include the loop, length and a sampled
character read. Startup is excluded. The [loop planner](../bbun/src/string_loops.blood)
escapes a stable primitive string once per nonempty batch when the native
method is intact. Short sequential and cyclic character sums read the
prepared result directly. A [guarded reduction](../bbun/src/simple_returns.blood)
can borrow a long string from a lexical binding while its loop runs.
A custom escape method or an argument with side effects uses a regular
function call. The reported cost per iteration includes reuse.
See [before and after measurements](html-imports.md#repeated-strings).
The [changing-input control](../bench/fixtures/escape-varied.js) rotates
plain text, markup, Unicode and an apostrophe and checks the result against
independently escaped strings. The planner can reuse short strings by array slot within one loop. See the [rotating-input results](html-imports.md#rotating-four-strings).

[Isolated](../site/public/escape-isolated.json) runs each input in a fresh
process. [Original](../site/public/escape.json) and [reversed](../site/public/escape-reverse.json)
share one process across eight inputs. [Short](../site/public/escape-boundary.json)
runs 14 additional cases separately, with 5,000 calls per batch.

The [previous benchmark directory](https://github.com/notacatco/bloody-bun/tree/c549645/bench)
contains the JavaScriptCore harness, instrumentation and earlier workloads.
