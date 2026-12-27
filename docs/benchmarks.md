# Reproduce the benchmarks

The [Blood harness](../bench/src/main.blood) compares Bun 1.5.0 with the
bbun 0.7.0-dev interpreter built from the [engine source](../engine/src/main.blood).
The published run used Blood 0.0.22 on an Apple M3 Pro running macOS ARM64.
Bun runs the comparison workloads and checks generated bundles.

From the repository root on macOS with Blood, Bun and tar on PATH, run

```sh
blood pkg fetch
bash tools/build.sh
(cd bench && blood test && blood build -o ../build-bench)
./build-bench
./build-bench --check
```

The default run replaces the nine data files in `site/public/` and updates
the README results. To run one suite, pass `runtime`, `json-phases`, `packages`, `bundles`, `modules`,
`escape-isolated`, `escape`, `escape-reverse` or `escape-boundary`. Use
`./build-bench report` to validate the results and refresh the README.
`--check` checks the saved data and README without running either CLI.
Set `BENCH_CPU` to the machine's model if sysctl is unavailable.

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

Six JavaScript snippets run via `-e`. Both CLIs load the same ESM and
TypeScript files, including disk reads, resolution and transpilation.
The runner checks exact stdout against the fixture on every invocation.
Startup includes printing 42 and exiting.

## JSON profile

With 25,000 unique names and shuffled IDs, bbun took **1.955 ms** versus
Bun’s **4.154 ms** from creation through checksum verification. That’s
52.9% less elapsed time on this machine. bbun won all 100 pairs in each phase.

| Phase | bbun median | Bun median | bbun P95 | Bun P95 | bbun wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Array.from | 0.535 ms | 1.026 ms | 0.575 ms | 1.100 ms | 100/100 |
| JSON.stringify | 0.268 ms | 0.504 ms | 0.290 ms | 0.522 ms | 100/100 |
| JSON.parse | 0.598 ms | 1.536 ms | 0.635 ms | 1.626 ms | 100/100 |
| Read and verify | 0.547 ms | 1.078 ms | 0.605 ms | 1.108 ms | 100/100 |
| Total | 1.955 ms | 4.154 ms | 2.042 ms | 4.305 ms | 100/100 |

### What the timer covers

Run `./build-bench json-phases` to repeat the [100 pairs](../site/public/json-phases.json).
Both CLIs run the same [JavaScript file](../bench/fixtures/json-phases.js).
Five calls to `Bun.nanoseconds()` mark the boundaries. Total is the median
elapsed time from the first timestamp to the last on each run.

For index `i`, the name is `"user-"+i` and the ID is
`(i*7919+1237)%25000`. Since 7,919 and 25,000 are coprime, every ID
occurs once. Both engines produced identical 802,781-byte JSON.

bbun materializes all 25,000 parsed objects during `JSON.parse`. Each
has a distinct reference and its own number and string slots. The loop
reads each ID, multiplies it by the one-based position and adds one for
each name that exactly matches its expected value. The script checks
**3,906,204,637,500** before the final timestamp. The runner checks the
printed checksum again. Length and identity checks follow the timer.

An [engine test](../engine/src/eval_tests.blood) checks all 50,000
stored values and all references, then checks them again after conversion
to the general object layout. [Integration tests](../tests/json.test.ts)
cover mismatched digits, Unicode, reordered keys, mutation and invalid JSON.

### Where the time went

The [same workload on 3fb0872](../bench/results/json-unique-before.json)
took 114.513 ms on bbun. Building the array took 42.510 ms and reading
the result took 64.279 ms. Varying both fields sent those loops through
the general interpreter.

The [record implementation](../engine/src/number_text.blood) handles
two-field records with an unsigned integer and an unescaped string in
either key order. The mapper evaluates numeric expressions and constructs
each indexed name. The writer reuses key punctuation and writes each
row’s values. The parser checks every integer, string and delimiter.
Escapes, unsupported number formats and changing shapes can use the
[general parser](../engine/src/json.blood).

The [loop planner](../engine/src/numeric_loops.blood) evaluates the
weighted sum in JavaScript order. It compares each stored name against
the prefix and every decimal digit of the index without allocating
a temporary comparison string. These timings describe a uniform shape
with predictable names. They do not establish a speedup on arbitrary JSON.

The [allocation profile](../bench/results/json-unique-allocations.txt)
shows 32-byte objects and 8.0 MiB allocated across the entire process.
To reproduce it, run
`blood profile engine.main --alloc --limit 15 -- bench/fixtures/json-unique.js`
on the [untimed copy](../bench/fixtures/json-unique.js).

### Full process

The [CLI benchmark](../site/public/results.json) includes startup, all four
phases, printing the checksum and exit. bbun won 100 of 100 pairs.

| Full process | bbun | Bun 1.5.0 |
| --- | ---: | ---: |
| Median | 4.81 ms | 14.17 ms |
| P95 | 5.34 ms | 15.03 ms |

### Earlier fixture with a constant name

The [previous workload](https://github.com/jbouhier/bloody-bun/blob/3fb0872/bench/fixtures/json-phases.js)
used sequential IDs and the same name for every row. Its
[0.632 ms total](https://github.com/jbouhier/bloody-bun/blob/3fb0872/site/public/json-phases.json)
covers a different amount of work. The profiles below refer to that fixture.

The [previous full traversal](https://github.com/jbouhier/bloody-bun/blob/2ef2459/site/public/json-phases.json)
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
[engine](../engine/src/record_series.blood) now allocates a contiguous
array of objects. Each object owns a number and a string slot. The objects
share keys and a prototype. Each array entry points to a distinct object.
The engine releases the input columns before the first read.

The [loop](../engine/src/numeric_loops.blood) follows each reference,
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

The [numeric loop planner](../engine/src/numeric_loops.blood) now resolves
field positions once for eligible counted loops over fresh, uniform
records. The [engine](../engine/src/record_series.blood) reserves storage
for the whole array, assigns each row its own heap identity and stores
its values in consecutive slots. The loop reads those stored values in
JavaScript addition order. Rows that have already escaped, accessors
and unsupported expressions use ordinary evaluation.

The [object layout](../engine/src/values.blood) keeps optional state such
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
with `blood profile engine.main --alloc --limit 15 -- bench/fixtures/json-materialized.js`.
Allocation counts are rounded.

These results cover a repeated record shape. The [mapper](../engine/src/numeric_arrays.blood)
stores one index column and constant fields. The writer reuses encoded
text across rows. The compact parser validates each integer and checks
every constant and delimiter. Other shapes and revivers use the
[general JSON paths](../engine/src/json.blood).

## Regex profile

In the [earlier regex run](../bench/results/json-allocation-before.json), the script matched `[a-z]+-[0-9]+` globally against 50,000 repetitions
of `bun-42 blood-13 ` and checked the count of 100,000. The full-process median fell from
15.85 ms to 7.87 ms. Bun measured 10.64 ms. bbun finished first in all
100 pairs.

A one-second macOS profile of the previous engine recorded 331 samples in capture
matching and 307 in character counting. The engine scanned the input
to check UTF-16 offsets and scanned most of it again to save the
context of the last match.

The [global match loop](../engine/src/regexp_strings.blood) uses byte
offsets for ASCII input. Simple greedy patterns can collect whole matches
directly. Groups, alternatives and lazy quantifiers use the capture
matcher. Custom exec methods still run for each attempt.

| Median phase | Previous bbun | Optimized bbun | Bun 1.5.0 |
| --- | ---: | ---: | ---: |
| String.repeat | 0.030 ms | 0.029 ms | 0.003 ms |
| String.match | 12.080 ms | 4.284 ms | 2.287 ms |

Run `./bbun bench/fixtures/json-regex-phases.js` to repeat the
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

The [engine](../engine/src/numeric_arrays.blood) now sorts packed numbers
with Blood’s stable sort when the comparator simply returns `a - b` or
`b - a`. Equal values keep their order, including signed zeros. Arrays
with holes, accessors or NaNs and custom comparator logic use the general
path. For plain array-like sources, `Array.from` can also evaluate pure
arithmetic on the index without creating a callback frame per element.

Run `./bbun bench/fixtures/sort-phases.js` to time the two phases.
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
`./bbun bench/fixtures/map-phases.js`. The [diagnostic](../bench/fixtures/map-phases.js)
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

The [Map implementation](../engine/src/collections.blood) uses an entry's
insertion slot directly when its numeric key equals its position. It checks
the stored key on every read. Other keys use the hash index. Both paths
share the same insertion order, including after deletion and reinsertion.

The largest gain came from resolving local variables, arithmetic and
built-in methods once per [eligible numeric loop](../engine/src/numeric_loops.blood).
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

## Single-file builds

[Graph generator and runner](../bench/src/bundles.blood) · [Raw milliseconds](../site/public/bundles.json)

Each trial builds index.ts to a fresh app.js. One graph chains 33 files.
The other three import a shared file, package or path aliases through 32
branches. After timing, the harness runs each output on Bun, verifies its
sum and checks repeated bbun builds for byte equality.

## Repeated module loads

[Runner](../bench/src/warm.blood) · [JS workload](../bench/fixtures/import.js) · [Raw nanoseconds](../site/public/modules.json)

Each process primes one CommonJS, JSON, TypeScript or dynamic ESM import,
checks the export, then times 128 requests for the same specifier. Each
request must return the original object. The per-request time includes the
loop, identity comparison and any promise await.

## Warm HTML calls

[JS workload](../bench/fixtures/escape.js) · [Inputs](../bench/fixtures/html.json) · [Short strings](../bench/fixtures/boundary.json)

The script checks the escaped string against the fixture, warms one batch,
then times one batch with Bun.nanoseconds(). Both batches must produce the
same checksum. Nanoseconds per call include the loop, length and a sampled
character read. Startup is excluded.

[Isolated](../site/public/escape-isolated.json) runs each input in a fresh
process. [Original](../site/public/escape.json) and [reversed](../site/public/escape-reverse.json)
share one process across eight inputs. [Short](../site/public/escape-boundary.json)
runs 14 additional cases separately, with 5,000 calls per batch.

The [previous benchmark directory](https://github.com/jbouhier/bloody-bun/tree/c549645/bench)
contains the JavaScriptCore harness, instrumentation and earlier workloads.
