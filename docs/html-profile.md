# HTML escaping

This archive covers the JavaScriptCore releases through v0.6.9. See the [Blood engine benchmarks](benchmarks.md) for current measurements.

On Apple M3 Pro, bbun 0.6.2 lost every one of the 100 pairs on each of
these five inputs. All 13 process-level cases still had lower median, mean
and p95 times than Bun. The two harnesses time different work.
See the [original comparison](https://github.com/notacatco/bloody-bun/blob/861779c/site/public/escape.json)
and [instrumented samples](../bench/results/stages.json).

## Scanner design in 0.6.1

[Bun's C++ binding](https://github.com/oven-sh/bun/blob/bun-v1.5.0/src/jsc/bindings/escapeHTML.cpp)
and [Highway routines](https://github.com/oven-sh/bun/blob/bun-v1.5.0/src/jsc/bindings/highway_strings.cpp)
can work directly with 8-bit and 16-bit strings. Bun scans for the first match,
returns unchanged strings directly, counts expansion and writes into an
exact-sized string. Its [benchmark cases](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/bench/snippets/escapeHTML.mjs)
separate short, clean, sparse and dense inputs.

Our [adapter](https://github.com/notacatco/bloody-bun/blob/v0.6.9/src/jsc.c) exposes UTF-16 units to [Blood](https://github.com/notacatco/bloody-bun/blob/v0.6.9/src/html.blood).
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
trial. We dropped all three variants. See [v0.6.1 measurements](https://github.com/notacatco/bloody-bun/blob/a42913f/site/public/escape.json)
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
Compare [100 trials per version](https://github.com/notacatco/bloody-bun/blob/861779c/site/public/escape.json).

Against 0.6.1, the short plain median fell from 93.6 to 33.0 ns. Dense
Latin-1 and UTF-16 improved by 8.1% and 10.5%. Short markup measured 0.1 ns
slower and sparse Latin-1 measured 62.5 ns slower (both under 0.3%). Treat
those two as unresolved given the variation across runs. Bun still leads on
five of eight warm cases.

## Where the time goes

Medians in ns per call. Bun and bbun are from the unmodified executables.
The middle columns come from a separate bbun build, with each path timed
independently and including previous work. The public short plain path skips
native code.

| Input | Bun 1.5 | Identity | JSString | UTF-16 access | First block | Build buffer | Native | bbun 0.6.2 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Short plain | 23.2 | 27.6 | 68.6 | 84.5 | 89.1 | 97.0 | 96.4 | 33.0 |
| Short markup | 28.9 | 26.7 | 74.3 | 91.0 | 93.7 | 125.0 | 208.5 | 202.8 |
| Latin-1 plain | 2,142 | 25 | 619 | 2,256 | 6,917 | 6,917 | 6,917 | 6,875 |
| Latin-1 dense | 51,533 | 25 | 622 | 2,116 | 2,100 | 48,250 | 62,000 | 88,100 |
| UTF-16 plain | 4,707 | 25 | 1,227 | 1,240 | 6,833 | 6,771 | 7,042 | 7,167 |

1. **Short plain.** The 10-unit input never crosses the JS binding. Each
   indexed character goes through up to five comparisons. Bun checks eight
   bytes at once using a 64-bit word on its short 8-bit path. A native
   identity call alone exceeds Bun's entire median here.
2. **Short markup.** The first unit is a match. Finding it adds little.
   Converting the input costs more than Bun's entire call. Returning the
   escaped result also matters. Suppressing JSC string creation lowered the
   instrumented median from 208.5 to 125 ns. Faster searching alone cannot
   close this gap. A new binding would need tests for coercion, exceptions,
   embedded NULs and lone surrogates.
3. **Latin-1 plain.** The fixture is 61,440 ASCII characters. Bun reads its
   8-bit string directly. Our adapter requests 122,880 bytes of UTF-16.
   The path through character access alone took about as long as Bun's full
   call. The rest is mostly a complete scan with no output allocation.
4. **Latin-1 dense.** The 60,800-unit input contains 22,400 escapes. The
   first scan stops immediately. Building the expanded buffer dominates the
   pre-output path. Bun can write one-byte output directly. bbun builds a
   UTF-16 vector and creates a JSC string. The native and public instrumented
   paths diverge substantially on dense inputs. Allocation, collection and
   batch order can affect these timings. The difference cannot be attributed
   to the JS wrapper alone. Use the unmodified binaries to judge improvements.
5. **UTF-16 plain.** Both engines need wide characters. Access adds little
   after JSString conversion. Most time goes to searching all units for
   five ASCII values. This is the cleanest test of the scanner itself.

[Bun binding and scalar paths](https://github.com/oven-sh/bun/blob/bun-v1.5.0/src/jsc/bindings/escapeHTML.cpp)
· [Bun SIMD kernels](https://github.com/oven-sh/bun/blob/bun-v1.5.0/src/jsc/bindings/highway_strings.cpp)
· [bbun adapter](https://github.com/notacatco/bloody-bun/blob/v0.6.9/src/jsc.c) · [Blood scanner](https://github.com/notacatco/bloody-bun/blob/v0.6.9/src/html.blood)

## Reproduction

Run `bun bench/bridge.ts /tmp/stages.json` at the commit that introduced
this document. The temporary build adds callbacks for identity, creating and
releasing a JSString, requesting characters and length, finding the first
candidate block, and building a buffer with the output conversion suppressed.
Each partial callback returns the original input. A compiler barrier keeps the
buffer observable. The other two paths call the native and public functions.
All paths check their expected output, warm up, then time a batch including a
length and character read. The first three use at least 512 iterations for
timer resolution. Each of 100 fresh processes rotates stage order after five
discarded processes. These are cumulative timings, so adding columns or
treating differences as exact component costs would be misleading.

## What changed in 0.6.3

Short plain strings use a switch in the JS binding. Blood checks 16 UTF-16
units at once for the interval 34 through 62. Every HTML metacharacter falls
in it. On any candidate, the exact scanner resumes at the same block, so a
digit or punctuation mark costs one extra check per clean span. The Apple
Silicon build emits vector addition and unsigned comparison for the interval
test. A 64-unit version showed no clear benefit. A regular expression shortcut
favored ASCII but slowed wide text and risked changing JS match state.

### Isolated comparisons

One fixture per process. Each cell is a median in ns per call except p95 and
wins. Wins count trials in which 0.6.3 took less time than Bun. Use these
figures for a single workload. The earlier table describes the original
shared-process sequence and its probes.

| Input | Bun | 0.6.2 | 0.6.3 | 0.6.3 p95 | Wins / 100 |
|---|---:|---:|---:|---:|---:|
| Short plain | 23.2 | 32.6 | 27.5 | 29.8 | 7 |
| Short markup | 57.5 | 197.3 | 197.3 | 208 | 0 |
| Latin-1 plain | 2,205 | 8,708 | 5,896 | 6,583 | 0 |
| Latin-1 sparse | 28,607 | 21,813 | 19,813 | 22,250 | 100 |
| Latin-1 dense | 50,531 | 73,900 | 74,250 | 80,000 | 0 |
| UTF-16 plain | 4,792 | 8,750 | 5,979 | 6,833 | 1 |
| UTF-16 sparse | 33,398 | 24,750 | 22,875 | 25,625 | 100 |
| UTF-16 dense | 72,173 | 75,300 | 75,450 | 86,500 | 19 |

All three plain inputs improved over 0.6.2 in every isolated pair. Short
markup was flat. The two dense medians rose 0.5% and 0.2%. Neither dense
case shows a consistent speedup. Both sparse cases improved.

### Order effects

Changing fixture order changes which code has warmed up, the heap state and
when garbage collection may run. This experiment does not distinguish those
causes. In particular, both dense fixtures consume 60,800 UTF-16 units and
produce 144,000 units. With each run alone, their bbun times differ by just
1.2 µs. The 32 µs spread in the original sequence cannot be explained by
output size.

* Dense UTF-16 goes from 56.4 µs in last place to 76.0 µs first and 75.5 µs
  alone. Bun takes 72.2 µs alone. Counting this as a general win was premature.
* Sparse UTF-16 wins in isolation and loses when run immediately after dense
  UTF-16. The plain UTF-16 result flips the other way in reverse order.
* Short markup is still the largest relative gap. Bun's own median changes
  from 28.9 ns in the original sequence to 57.5 ns alone. Longer warmup alone does not reproduce this change.

[Isolated samples](https://github.com/notacatco/bloody-bun/blob/afdbd09/site/public/escape-isolated.json) ·
[Original order](https://github.com/notacatco/bloody-bun/blob/afdbd09/site/public/escape.json) ·
[Reverse order](https://github.com/notacatco/bloody-bun/blob/afdbd09/site/public/escape-reverse.json) ·
[Runner](https://github.com/notacatco/bloody-bun/blob/c549645/bench/escape.ts)

### Does short markup just need more warmup?

Run `bun bench/escape.ts /path/to/v0.6.2/bbun --warmup` with 0.6.3 built
locally. Each input gets its own process. Every batch contains 3,000 calls.
These [100 trials per setting](../bench/results/markup-warmup.json) keep the timed
batch fixed and vary only the number of warm batches inside the process.

| Warm calls | Bun 1.5 | bbun 0.6.2 | bbun 0.6.3 |
|---:|---:|---:|---:|
| 3,000 | 57.2 ns | 198.3 ns | 199.2 ns |
| 12,000 | 58.5 ns | 200.5 ns | 202.7 ns |
| 48,000 | 68.1 ns | 214.7 ns | 216.3 ns |

Even after 48,000 warm calls bbun took 3.18 times as long. The settings
ran sequentially, so small differences across rows could reflect system
load. The next useful measurement is allocation during output conversion.

## Short UTF-16 scans in 0.6.7

Below 16 UTF-16 units, 0.6.6 read one-character strings with indexed JS
access. Wide characters made this path particularly expensive. The binding
now reads numeric units with a captured charCodeAt. Only units 32 to 63
can match. Subtract 32 and test a bit for each of 34, 38, 39, 60 and 62.
The range check prevents higher Unicode characters from aliasing those
bits. Blood still handles all escaping and inputs of at least 16 units.

The [short suite](https://github.com/notacatco/bloody-bun/blob/2c5a5d8/site/public/escape-boundary.json) measures 100 isolated
trials per case with a 5,000-call batch. Wide 15 is 15 copies of 東. The
lookalike fixture is ĢĦħļľ repeated three times. Every code unit gets a
separate correctness check both alone and within a short string.

| Input | Bun 1.5.0 | bbun 0.6.6 | bbun 0.6.7 |
| --- | ---: | ---: | ---: |
| ASCII 15 | 24.7 ns | 33.4 ns | 28.4 ns |
| Wide 15 | 26.6 ns | 456.9 ns | 28.5 ns |
| Wide 16 | 27.0 ns | 79.7 ns | 79.6 ns |
| Entity lookalikes | 26.7 ns | 461.2 ns | 28.6 ns |
| Astral characters and markup | 35.7 ns | 664.4 ns | 179.8 ns |
| Match at unit 15 | 38.1 ns | 227.0 ns | 225.8 ns |

The two 15-unit wide fixtures improved in every pair against 0.6.6.
A match in the final position of a 31-unit string measured 0.1% slower
on the unchanged native path. Bun led on all 14 diagnostic medians.

A [32-unit prototype](../bench/results/escape-trial32.json) lowered the 31-unit plain
ASCII median from 107.4 to 51.2 ns. It raised the 31-unit final-match
median from 204.7 to 242.7 ns because the binding and native scanner
both traversed the prefix. We retained 16. To reproduce the prototype,
change the short guard in src/main.blood to 32, rebuild, then run the
[boundary suite](benchmarks.md#warm-html-calls) with a separate output copy.

The first version combined the length and intrinsic checks into a single
branch. Its 24-call UTF-16 plain batch took 6.38 µs versus 6.08 µs in 0.6.6.
Separating the length check keeps the native path independent of the
short scanner. In a [separate control](../bench/results/escape-plain.json), 24 calls
per batch measured 5.75 versus 6.17 µs per call. With 256 calls the same
versions measured 5.08 versus 5.01 µs, a 1.4% increase. The change in
direction with batch length rules out claiming a general speedup for long
strings.

The main isolated rerun still gave bbun two wins in eight inputs. Short
plain strings dropped from 27.4 to 25.3 ns per call. Short markup moved
from 206.3 to 204.2 ns. Sparse Latin-1, dense Latin-1 and dense UTF-16
rose by 0.6%, 0.5% and 1.0% respectively. Their inputs exceed the cutoff.

## Short HTML output

[Bun's writer](https://github.com/oven-sh/bun/blob/bun-v1.5.0/src/jsc/bindings/escapeHTML.cpp#L61-L102)
writes into the final string. bbun uses the public JavaScriptCore API,
which copies the result. In 0.6.8 the Blood writer removes one temporary
heap allocation for escaped inputs up to 32 UTF-16 units. Each unit expands
to at most six, so a 384-byte stack buffer covers even 32 consecutive quotes.
A separate function keeps that storage off the long-input path.

For inputs below 16 units the adapter has already checked for markup.
The writer skips a second scan. For 16 to 32 units it copies the clean
prefix and starts escaping at the first matching block.

Median ns per call across 100 paired trials. Wins count pairs faster than
0.6.7. See the [isolated suite](https://github.com/notacatco/bloody-bun/blob/9331b27/site/public/escape-isolated.json) and
[boundary suite](https://github.com/notacatco/bloody-bun/blob/9331b27/site/public/escape-boundary.json).

| Input | Bun | 0.6.7 | 0.6.8 | Wins |
|---|---:|---:|---:|---:|
| Short markup | 57.8 | 199.7 | 194.7 | 81 |
| Late match 31 | 41.7 | 204.0 | 192.0 | 86 |
| Astral and markup | 36.0 | 177.8 | 169.7 | 77 |
| Apostrophe | 40.3 | 185.6 | 176.2 | 79 |
| Early match | 49.9 | 197.9 | 190.3 | 81 |
| Late match | 38.3 | 224.5 | 217.9 | 75 |

Short markup still costs 3.37 times as much as Bun. The next experiment
should isolate the cost of returning a new JS string through the binding.
Clean wide text at 15 units regressed from 27.4 to 28.6 ns. It bypasses
the writer. Long dense Latin-1 and UTF-16 rose 0.6% and 0.3% respectively.
We dropped a prototype with shared constant arrays after larger dense
slowdowns and kept inline entity stores.

## Returning a JS string in 0.6.8

How much time could a faster Blood writer recover? Run
`bun bench/bridge.ts bench/results/output-068.json --output` on the 0.6.8 sources.
Each fixture has 100 fresh processes after five discarded trials. Within
a process the eight probe stages rotate order. [Raw samples](../bench/results/output-068.json).

Median ns per call. Each column runs from the JS caller through the named
operation and back. The first three columns return the original input.
The native and public calls return the escaped string.

| Input | Access UTF-16 | Build buffer | Create and release JSString | Native | Public |
|---|---:|---:|---:|---:|---:|
| Short markup | 90.5 | 118.3 | 149.7 | 197.8 | 203.5 |
| Late match 31 | 98.9 | 118.8 | 150.6 | 197.0 | 204.5 |
| Astral and markup | 81.0 | 90.8 | 122.9 | 163.7 | 184.4 |
| Apostrophe | 89.0 | 103.1 | 137.1 | 177.5 | 191.2 |
| Early match | 95.4 | 113.0 | 148.5 | 191.0 | 205.9 |
| Late match | 95.4 | 113.1 | 148.9 | 192.3 | 228.4 |

For short markup, creating and releasing the JSString adds 31.4 ns to
the median. Wrapping it with JSValueMakeString and reading the returned
value adds another 48.1 ns. These differences include memory management
and the caller's character read. A faster scan alone leaves both costs
in place. The first-block probe in the raw data measures a standalone scan.
Inputs under 16 units skip that step inside the native writer.

### Can the adapter build the output faster?

Run `bun bench/short-writer.ts` with bbun 0.6.8. One prototype concatenates
a character or entity per unit. The other slices clean spans between matches.
Both receive strings directly and skip coercion. Each row has 100 paired
trials with four fresh processes per trial, rotating execution order.
Each process checks exact output, warms one batch, then times another
with a length and character read. [Raw samples](../bench/results/short-writer.json).

| Input, ns per call | Bun 1.5 | bbun | JS per unit | JS spans |
|---|---:|---:|---:|---:|
| Short markup | 28.5 | 193.7 | 579.3 | 614.0 |
| Late match 31 | 23.5 | 190.4 | 511.9 | 528.8 |
| Astral and markup | 17.9 | 169.0 | 414.7 | 264.4 |
| Apostrophe | 21.8 | 172.2 | 262.8 | 288.0 |
| Early match | 32.0 | 187.0 | 330.2 | 327.0 |
| Late match | 20.0 | 213.3 | 336.5 | 351.5 |

Both prototypes lost all six medians to Blood. Keep the native writer.
This harness calls a local function reference directly. The site suite
looks up Bun.escapeHTML inside a parameterized loop. Bun measured 28.5 ns
here and 57.8 ns in the site's isolated short markup test. Compare timings
within each harness. The effect of the call site deserves its own control.

## Short markup call sites

In a separate checkout at c35ef48, apply the [experimental patch](../bench/patches/markup-descriptors.patch)
with `git apply --unidiff-zero /path/to/markup-descriptors.patch`. Build
with `bash tools/build.sh` and run the [runner](https://github.com/notacatco/bloody-bun/blob/c549645/bench/markup-call.ts)
from that checkout using `bun /path/to/markup-call.ts /path/to/v0.6.8/bbun`.
Both binaries report 0.6.8. The baseline is the release. The candidate
matches Bun's namespace and escapeHTML descriptors and checks the length
of string inputs before entering the coercion path. Times are ns per call.
[Raw samples and exact scripts](../bench/results/markup-call.json).

Each of 100 trials rotates the ten callers. For each caller, rotate the
three executables through all six orders. Start a fresh process, verify
the escaped result, warm 3,000 calls and time 3,000 more. Each iteration
reads the length and one character. Five initial trials are discarded.

The first four rows pass both input and iteration count into the loop.
The namespace alias holds Bun itself. The wrapper is a plain object with
the same function. The remaining rows change whether the loop closes over
its input and whether it has a literal iteration count.

| Caller | Input | Count | Bun 1.5 | bbun release | bbun candidate |
|---|---|---|---:|---:|---:|
| `Bun.escapeHTML` | Argument | Argument | 59.1 | 196.8 | 197.5 |
| `namespace.escapeHTML` | Argument | Argument | 59.8 | 195.7 | 198.0 |
| `wrapper.escapeHTML` | Argument | Argument | 29.5 | 196.3 | 197.3 |
| `write` | Argument | Argument | 29.7 | 195.0 | 196.7 |
| `Bun.escapeHTML` | Argument | Literal | 59.1 | 195.5 | 197.3 |
| `Bun.escapeHTML` | Captured | Argument | 59.1 | 195.5 | 196.0 |
| `Bun.escapeHTML` | Captured | Literal | 57.8 | 196.3 | 197.7 |
| `write` | Argument | Literal | 29.7 | 196.2 | 196.3 |
| `write` | Captured | Argument | 30.1 | 195.8 | 196.8 |
| `write` | Captured | Literal | 28.8 | 197.7 | 197.5 |

Bun took 59.1 ns through the global and 59.8 ns through a local reference
to the same namespace. A plain object holding the function took 29.5 ns.
Calling the function directly took 29.7 ns. Capturing the input and fixing
the trip count together changed the global result by just 1.3 ns.

[Bun registers escapeHTML](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/jsc/bindings/BunObject.cpp#L968)
as a function of length two on a [custom object with a static property table](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/jsc/bindings/BunObject.cpp#L1042-L1054).
The measurements isolate the receiver as the important difference here.
They cannot distinguish a property lookup from changes to JIT code generation.
Keep the public method call in the site benchmark.

The bbun release stayed within 195.0 to 197.7 ns across all ten callers.
The candidate passed 63 tests including the new descriptor check. Nine
medians rose by 0.1 to 2.3 ns, so the patch stays experimental. The two
changes need separate trials before attributing the slowdown to either.

## Long plain scans in 0.6.9

[Bun's UTF-16 scanner](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/jsc/bindings/highway_strings.cpp#L792-L832)
compares each vector with all five entities and locates the first matching
lane. bbun only needs the first matching 16-unit block. The writer handles
the clean prefix inside that block.

In 0.6.8 the fast filter checked the interval 34 through 62 every 16 units.
The Apple Silicon binary packed the mask and transferred it to a scalar
register for each decision. In 0.6.9 Blood subtracts 34 modulo 65,536
and takes pairwise unsigned minima across four vectors. Only the original
interval maps to 0 through 28. If any minimum falls in that range the
exact scanner starts at the beginning of the group. This preserves the
first match and handles digits, punctuation and partial groups.

On the M3 Pro, `otool -tvV bbun` shows six `umin.8h` instructions combining
eight 128-bit registers before one mask check for 64 units. A 128-unit
prototype slowed both sparse fixtures and dense Latin-1. We dropped it.

[100 isolated pairs](https://github.com/notacatco/bloody-bun/blob/v0.6.9/site/public/escape-isolated.json) per input on the
M3 Pro, in ns per call. Wins count pairs faster than 0.6.8.

| Input | Bun 1.5 | 0.6.8 | 0.6.9 | Wins |
|---|---:|---:|---:|---:|
| Latin-1 plain | 2203.1 | 5500.0 | 4958.3 | 90 |
| UTF-16 plain | 4793.4 | 5750.0 | 5166.7 | 87 |
| Latin-1 sparse | 29265.6 | 19750.0 | 20125.0 | 36 |
| UTF-16 sparse | 34132.8 | 22812.5 | 23031.3 | 49 |
| UTF-16 dense | 73856.3 | 75400.0 | 76000.0 | 45 |

Plain Latin-1 took 9.8% less time and plain UTF-16 took 10.1% less.
Bun still led both isolated cases. In the reversed sequence Latin-1
plain was flat between bbun versions. Sparse Latin-1 regressed 1.9%,
sparse UTF-16 rose 1.0% and dense UTF-16 rose 0.8%. Both sparse inputs
still beat Bun. An experiment restoring the 16-unit filter after the
first match failed to recover the sparse Latin-1 loss.

The next scan test should move the first digit or punctuation across
each group. Both plain fixtures avoid the filter's false positives.

## One false positive in a long string

A leading digit made 0.6.9 scan the entire string with five comparisons
per vector. [82e91f2](https://github.com/notacatco/bloody-bun/commit/82e91f2)
checks the first suspect group of 64 units exactly. If it contains no
entity, the fast filter resumes at the next group. A second suspect group
switches to the exact scanner for the remainder. This bounds the extra
work on punctuation-heavy text. Once the writer starts, it uses the
original scanner. A prototype that retried inside the writer slowed
dense Latin-1 by 8.2% in the isolated suite and was discarded.

Both bbun builds identify as 0.6.9. Compare the tagged release at 55aae86
with source at 82e91f2. With the new binary built locally and the runner
from the c549645 checkout, use `bun bench/escape.ts /path/to/release/bbun --filter`.
The [20 diagnostics](../bench/results/escape-filter.json) use 16,384 copies of
ASCII a or wide 東 with selected units replaced by a digit or equals sign.
None requires escaping. Each cell is a median in ns per call over 100
paired trials, one fresh process per binary and fixture, 96 warm calls
and 96 timed calls. Wins count pairs faster than the release.

| Input | Bun 1.5 | Release | 82e91f2 | Wins |
|---|---:|---:|---:|---:|
| ASCII clean | 644.7 | 1416.7 | 1437.5 | 57 |
| ASCII digit at 0 | 641.1 | 2406.3 | 1427.1 | 97 |
| ASCII equals halfway | 683.6 | 1984.4 | 1541.7 | 97 |
| ASCII digit every 64 | 670.4 | 2401.0 | 2255.2 | 78 |
| Wide clean | 1399.7 | 1020.8 | 1031.3 | 43 |
| Wide digit at 0 | 1400.0 | 2062.5 | 1052.1 | 100 |
| Wide equals halfway | 1451.0 | 1630.2 | 1020.8 | 98 |
| Wide digit every 64 | 1398.7 | 2020.8 | 1802.1 | 91 |

Moving a single digit across offsets 0, 16, 32, 48 and 64 cut the median
by 39.3% to 40.7% on ASCII and 49.0% to 51.8% on wide strings. Bun still
leads every ASCII case and both wide inputs with repeated digits. Clean
controls rose 1.5% on ASCII and 1.0% on wide text.

Keep these diagnostics separate from the [eight isolated controls](../bench/results/escape-filter-control.json).
The latter still show two bbun wins against Bun. Sparse and dense Latin-1
rose 0.6% and 0.9% against the release. The other six medians fell by
0.2% to 1.6%. In the [long plain control](../bench/results/escape-filter-plain.json)
Latin-1 moved from +0.8% at 24 calls to −0.5% at 256 calls. These small
shifts do not establish a consistent gain on clean strings.

## Repeated digits and punctuation

[Bun's UTF-16 search](https://github.com/oven-sh/bun/blob/f4d77acea0cafb126149762d7b155707ac7d99ec/src/jsc/bindings/highway_strings.cpp#L797-L832)
compares five values per vector. On Apple Silicon, LLVM already combines
two pairs in the bbun scanner. The disassembly of e422def shows three
`cmeq.8h` instructions per eight units. Writing out the bit masks by hand
gave the same instruction count.

[8707afc](https://github.com/notacatco/bloody-bun/commit/8707afc) changes the
exact scan after a second candidate group. Clamp each UTF-16 lane at 255
before selecting its low byte. All five targets are below 255. This keeps
the low byte of a wide code unit from falsely matching an ASCII entity.
Two NEON table lookups and a lane move pack 16 units into one register
for the five comparisons. A scalar packing loop produced 15 byte moves
in the hot path. Applying the packed mask to every check also increased
sparse Latin-1 time in two runs. The writer keeps the old wide comparisons.

Build e422def and 8707afc separately with Blood 0.0.22. Both identify as
0.6.9. With the candidate in the current directory run
`bun bench/escape.ts /path/to/baseline --filter bench/results/escape-packed.json`
and `bun bench/escape.ts /path/to/baseline /tmp/control`. See the
[20 diagnostics](../bench/results/escape-packed.json) and
[eight isolated controls](../bench/results/escape-packed-control.json).
Medians in ns per call over 100 paired trials on Apple M3 Pro.
Wins count pairs faster than e422def.

| Input | Bun 1.5 | e422def | 8707afc | Time saved | Wins |
|---|---:|---:|---:|---:|---:|
| ASCII digit every 64 | 626.1 | 2125.0 | 1937.5 | 8.8% | 83 |
| ASCII digit every 256 | 635.6 | 2088.5 | 1921.9 | 8.0% | 81 |
| Wide digit every 64 | 1418.2 | 1916.7 | 1687.5 | 12.0% | 97 |
| Wide digit every 256 | 1417.8 | 1942.7 | 1713.5 | 11.8% | 93 |

Bun still leads all four. Across the isolated controls, the six long
inputs shifted by less than 1% each. Short plain and markup rose by
2.3% and 0.6%. Neither reaches the new loop. The original eight cases
still give bbun two wins against Bun.
