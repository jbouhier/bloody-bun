# Why five HTML inputs lost to Bun

On Apple M3 Pro, bbun 0.6.2 lost every one of the 100 pairs on each of
these five inputs. All 13 process-level cases still had lower median, mean
and p95 times than Bun. The two harnesses time different work.
See the [original comparison](https://github.com/jbouhier/bun-blood/blob/861779c/site/public/escape.json)
and [instrumented samples](../bench/stages.json).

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
· [bbun adapter](../src/jsc.c) · [Blood scanner](../src/html.blood)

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

[Isolated samples](https://github.com/jbouhier/bun-blood/blob/afdbd09/site/public/escape-isolated.json) ·
[Original order](https://github.com/jbouhier/bun-blood/blob/afdbd09/site/public/escape.json) ·
[Reverse order](https://github.com/jbouhier/bun-blood/blob/afdbd09/site/public/escape-reverse.json) ·
[Runner](../bench/escape.ts)

### Does short markup just need more warmup?

Run `bun bench/escape.ts /path/to/v0.6.2/bbun --warmup` with 0.6.3 built
locally. Each input gets its own process. Every batch contains 3,000 calls.
These [100 trials per setting](../bench/markup-warmup.json) keep the timed
batch fixed and vary only the number of warm batches inside the process.

| Warm calls | Bun 1.5 | bbun 0.6.2 | bbun 0.6.3 |
|---:|---:|---:|---:|
| 3,000 | 57.2 ns | 198.3 ns | 199.2 ns |
| 12,000 | 58.5 ns | 200.5 ns | 202.7 ns |
| 48,000 | 68.1 ns | 214.7 ns | 216.3 ns |

Even after 48,000 warm calls bbun took 3.18 times as long. The settings
ran sequentially, so small differences across rows could reflect system
load. The next useful measurement is allocation during output conversion.
