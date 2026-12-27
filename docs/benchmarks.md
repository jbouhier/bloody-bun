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

The [phase benchmark](../bench/fixtures/json-phases.js) times three operations on
25,000 records with an integer ID and the same string. bbun had the lower
median for each operation and finished all three in **0.454 ms** versus
**1.229 ms** for Bun. This comparison excludes startup and exit.

| Phase | bbun median | Bun median | bbun P95 | Bun P95 | bbun wins |
| --- | ---: | ---: | ---: | ---: | ---: |
| Array.from | 0.090 ms | 0.584 ms | 0.109 ms | 0.667 ms | 100/100 |
| JSON.stringify | 0.134 ms | 0.256 ms | 0.151 ms | 0.275 ms | 100/100 |
| JSON.parse | 0.231 ms | 0.389 ms | 0.265 ms | 0.413 ms | 100/100 |
| Total | 0.454 ms | 1.229 ms | 0.522 ms | 1.339 ms | 100/100 |

Run `./build-bench json-phases` to repeat the [100 pairs](../site/public/json-phases.json).
Each fresh process runs the same file once. Four calls to `Bun.nanoseconds()`
mark the boundaries. Total is the median of each run's elapsed time from
the first timestamp to the last. Validation checks the 688,891-character
string, array size, sample values and object identity after timing.

### Where the time went

The [previous phase profile](../bench/results/json-allocation-phases.json)
measured 1.326 ms for creation, 0.996 ms for serialization and 2.752 ms for
parsing on bbun. The engine shared keys but still created 50,000 heap
objects across the two arrays. The writer visited every field and the
parser decoded repeated keys and values in every row.

- [Array.from](../engine/src/numeric_arrays.blood) recognizes a pure mapper
  with one index field and constant fields. It stores the index sequence
  implicitly and keeps one copy of the constants.
- [JSON.stringify](../engine/src/record_series.blood) encodes the fixed
  parts once. For consecutive indexes it reuses the leading digits for
  groups of 100 and writes the last two digits together.
- [JSON.parse](../engine/src/record_series.blood) reads the first record,
  then validates the complete input against its punctuation and constant
  fields. It decodes every unsigned integer independently. Parsing works
  on standalone text without retaining the source array or a string cache.

The arrays create an individual object when a row is first accessed.
Repeated reads return that same object. A workload that visits or mutates
every row pays additional costs outside these three timers. The
[regression tests](../tests/json.test.ts) compare output with Bun across
digit boundaries, edits, aliases, malformed input and serialization hooks.

The compact parser accepts canonical arrays of at least 4 KiB with one
unsigned integer column of up to 15 digits and repeated string, boolean
or null fields. Other inputs use the [general JSON paths](../engine/src/json.blood).
Custom serialization and revivers keep their JavaScript calls.

### Full process

The [CLI workload](../site/public/results.json) includes startup, the same
three operations, printing the last ID and exit. bbun won all 100 pairs.

| Full process | [Previous bbun](../bench/results/json-series-before.json) | Current bbun | Bun 1.5.0 |
| --- | ---: | ---: | ---: |
| Median | 9.38 ms | 2.99 ms | 9.50 ms |
| P95 | 10.37 ms | 3.25 ms | 9.97 ms |

### Allocation history

In the [original run](../bench/results/json-allocation-before.json), bbun took
26.43 ms and Bun took 11.25 ms. The first optimization allocated
[object tables](../engine/src/object_tables.blood) on demand and shared
[key lists](../engine/src/records.blood) across records.

| Blood allocation profile | Original | Shared keys | Compact records |
| --- | ---: | ---: | ---: |
| VM object before property storage | 1,128 B | 520 B | 528 B |
| Total allocations | 303,300 | 3,500 | 3,500 |
| Total bytes allocated | 111.2 MiB | 49.3 MiB | 3.7 MiB |
| Instrumented process RSS | 88.3 MiB | 39.1 MiB | 9.7 MiB |

The new array representation adds an eight-byte index to each VM object.
On this workload the two arrays use 1.9 MiB for their slots and the parsed
integer column reserves 224 KiB. The previous build reserved 37.4 MiB
on the VM heap to create all the rows up front.

To reproduce the [allocation profile](../bench/results/json-allocations.txt),
run the same fixture with Blood's allocation counters. Counts are rounded.
Allocated bytes include buffers that were later released.

```sh
blood profile engine.main --alloc --limit 15 -- -e 'const data=Array.from({length:25000},(_,id)=>({id,name:"blood"}));console.log(JSON.parse(JSON.stringify(data)).at(-1).id)'
```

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
