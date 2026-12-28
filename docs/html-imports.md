# HTML escaping and cached imports

## Repeated strings

On December 28, 2026, bbun had a lower median than Bun in all 38 fixed-input measurements. The [loop planner](../engine/src/numeric_loops.blood) now escapes an immutable local string once per nonempty batch. It streams sequential and wrapping character sums for short strings, preserving UTF-16 indexing and addition order. These numbers measure time per loop iteration with reuse. They do not estimate the cost of escaping fresh text.

## Rotating four strings

A second pass cut the rotating-input median from **59.0 to 28.6 ns** per iteration. Bun took 37.3 ns. The planner checks the selected array element on every iteration and reuses the prepared UTF-16 result for up to 32 slots with inputs up to 256 bytes each. The cache lasts one loop. New values on the next call get fresh results. This measures repeated selection from a small array.

The [raw baseline](../bench/results/loop-baseline.json) contains bbun samples by suite and input. The varied array lists Bun, bbun at `79a0a91` and bbun with per-slot reuse, in that order.

## Fixed-input measurements

Medians in ns per iteration on Apple M3 Pro. Each suite ran 100 pairs after five warmups on revision `0ee62a0`, then another 100 pairs with the change. Bun 1.5.0 is from the second run. The control rotated all three binaries for 100 trials each.


### [escape-isolated](../bench/results/loop-after/escape-isolated.json)

| Input | Before | After | Bun |
|---|---:|---:|---:|
| short plain | 24.5 | 2.1 | 26.0 |
| short markup | 62.5 | 2.9 | 63.3 |
| Latin-1 plain | 2413.2 | 951.4 | 2411.5 |
| Latin-1 sparse | 7877.6 | 1785.2 | 31367.2 |
| Latin-1 dense | 76062.5 | 10500.0 | 55872.9 |
| UTF-16 plain | 5881.1 | 4257.0 | 5245.6 |
| UTF-16 sparse | 19596.4 | 5854.2 | 36606.8 |
| UTF-16 dense | 85127.1 | 13677.0 | 78906.3 |

### [escape-boundary](../bench/results/loop-after/escape-boundary.json)

| Input | Before | After | Bun |
|---|---:|---:|---:|
| ASCII 15 | 25.8 | 2.0 | 27.7 |
| ASCII 16 | 18.5 | 2.0 | 27.8 |
| Wide 15 | 31.8 | 2.1 | 29.1 |
| Wide 16 | 32.2 | 2.1 | 29.4 |
| ASCII 31 | 24.5 | 2.0 | 29.4 |
| ASCII 32 | 27.2 | 2.0 | 25.6 |
| Wide 31 | 40.7 | 2.1 | 33.7 |
| Wide 32 | 33.9 | 2.1 | 27.3 |
| Late match 31 | 53.3 | 2.1 | 46.0 |
| Astral and markup | 33.9 | 2.1 | 40.4 |
| Apostrophe | 37.0 | 2.0 | 44.1 |
| Early match | 36.0 | 2.0 | 54.5 |
| Late match | 35.9 | 2.0 | 41.9 |
| Entity lookalikes | 23.5 | 2.1 | 29.7 |

### [escape](../bench/results/loop-after/escape.json)

| Input | Before | After | Bun |
|---|---:|---:|---:|
| short plain | 24.9 | 2.1 | 27.0 |
| short markup | 65.6 | 2.1 | 32.4 |
| Latin-1 plain | 2616.3 | 895.0 | 2404.5 |
| Latin-1 sparse | 8657.6 | 1695.3 | 32519.5 |
| Latin-1 dense | 84527.1 | 10345.9 | 57864.6 |
| UTF-16 plain | 6449.6 | 4223.9 | 5316.8 |
| UTF-16 sparse | 21737.0 | 5957.0 | 37998.7 |
| UTF-16 dense | 94391.6 | 13833.4 | 86985.4 |

### [escape-reverse](../bench/results/loop-after/escape-reverse.json)

| Input | Before | After | Bun |
|---|---:|---:|---:|
| UTF-16 dense | 86181.3 | 13958.4 | 80120.8 |
| UTF-16 sparse | 19556.0 | 5846.3 | 30283.9 |
| UTF-16 plain | 5734.4 | 4178.8 | 5359.4 |
| Latin-1 dense | 76704.1 | 10168.8 | 50950.0 |
| Latin-1 sparse | 7772.2 | 1630.2 | 33364.6 |
| Latin-1 plain | 2314.2 | 847.2 | 2446.2 |
| short markup | 59.9 | 2.0 | 30.3 |
| short plain | 22.0 | 1.5 | 6.9 |

## Cached imports

Dynamic import fell **18.5%** from 2,458.3 to 2,003.7 ns per request. It finished ahead of Bun in 72 of 100 pairs. Each call still creates a fresh promise and runs a queued job. The queue now stores the request directly. A namespace that exports `then` still goes through promise resolution.

Both loaders handle a single string argument directly and reuse the last normalized path for the same caller and specifier. Every request reads the active realm’s module map and current exports. The cache stores no resolution failures.

Medians in ns per request on the same Apple M3 Pro. Each build ran 100 pairs after five warmups. Each process primed one module and checked object identity across 128 requests. The [baseline](../bench/results/loop-baseline.json) is from `0ee62a0`. Bun medians and pair counts come from the [second run](../bench/results/loop-after/modules.json).

| Module | Before | After | Bun | bbun wins |
|---|---:|---:|---:|---:|
| CommonJS | 1501.8 | 1474.9 | 4054.2 | 100/100 |
| JSON | 1690.4 | 1515.6 | 4195.8 | 100/100 |
| TypeScript | 1677.9 | 1466.3 | 4148.8 | 100/100 |
| Dynamic import | 2458.3 | 2003.7 | 2149.9 | 72/100 |

## Earlier profile

On an Apple M3 Pro, short plain HTML started roughly 103× behind Bun. A control loop that skipped escaping but kept the string reads still took about 1.9 µs per iteration. The biggest cost was interpreting the loop.

In the earlier comparison the [numeric loop planner](../engine/src/string_loops.blood) now handles local string reads and guarded native escaping. That build called the escaper each iteration, reuses UTF-16 length and short wide code units for stable strings, and rechecks indexed inputs each time. A missing or non-string element resumes ordinary evaluation at that iteration. The [scanner](../engine/src/html.blood) filters 128 bytes at a time on clean prefixes and uses fixed-width entity writes for dense markup. Exact local module cache hits skip the filesystem and read the current exports.

The three-loop [profile](../bench/fixtures/escape-profile.js) produced checksum 1,112,000 in both builds. Across 11 process runs after three warmups, median wall time fell from 33.65 ms to 2.85 ms. Retired instructions fell from 515.89 million to 30.45 million and allocations from 143,800 to 3,800. These figures include process startup.

## Earlier scanner comparison

Median ns per operation, lower is better. Speedup compares the two bbun builds. All 27 medians improved and 14 were below Bun. Small differences near parity can vary between runs.

| Case | Before | After | Bun | Speedup |
|---|---:|---:|---:|---:|
| CommonJS | 13,453.0 | 1,595.9 | 3,564.0 | 8.43× |
| JSON | 13,457.8 | 1,559.9 | 3,607.3 | 8.63× |
| TypeScript | 13,461.4 | 1,529.0 | 3,539.4 | 8.80× |
| Dynamic import | 14,675.9 | 2,270.0 | 1,907.7 | 6.47× |
| short plain | 2,488.0 | 22.6 | 24.1 | 110.01× |
| short markup | 2,635.4 | 62.4 | 60.5 | 42.26× |
| Latin-1 plain | 27,843.8 | 2,434.0 | 2,219.6 | 11.44× |
| Latin-1 sparse | 33,368.5 | 7,914.1 | 29,888.0 | 4.22× |
| Latin-1 dense | 151,475.0 | 81,283.3 | 52,870.8 | 1.86× |
| UTF-16 plain | 42,190.1 | 6,239.6 | 5,143.2 | 6.76× |
| UTF-16 sparse | 74,834.6 | 20,619.8 | 34,919.2 | 3.63× |
| UTF-16 dense | 158,160.5 | 89,762.5 | 75,716.6 | 1.76× |
| ASCII 15 | 2,487.2 | 23.7 | 25.9 | 104.74× |
| ASCII 16 | 2,500.0 | 16.8 | 24.9 | 148.95× |
| Wide 15 | 2,625.0 | 31.9 | 28.0 | 82.40× |
| Wide 16 | 2,630.3 | 32.4 | 27.7 | 81.30× |
| ASCII 31 | 2,632.7 | 24.4 | 28.4 | 108.05× |
| ASCII 32 | 2,607.0 | 27.6 | 24.0 | 94.63× |
| Wide 31 | 2,751.4 | 42.3 | 31.4 | 65.06× |
| Wide 32 | 2,734.9 | 35.3 | 25.8 | 77.41× |
| Late match 31 | 2,625.0 | 53.9 | 42.7 | 48.75× |
| Astral and markup | 2,532.9 | 34.2 | 36.2 | 74.07× |
| Apostrophe | 2,509.7 | 36.5 | 39.8 | 68.72× |
| Early match | 2,538.7 | 36.2 | 51.2 | 70.17× |
| Late match | 2,517.1 | 35.0 | 37.6 | 71.95× |
| Entity lookalikes | 2,644.1 | 23.5 | 26.4 | 112.59× |
| changing inputs | 2,881.1 | 56.2 | 36.0 | 51.25× |

## Method

Darwin arm64, Blood 0.0.22, Bun 1.5.0. Before is the local build immediately before this pass, including earlier string and property work. Each sample starts a new process and times only the JS batch. The binaries rotate order with five warmups each. The initial 26 cases ran 100 times on the first optimized build. After adding indexed inputs, the final comparison above reran those cases 30 times and the changing-input case 100 times per binary.

HTML timings include the loop, escaping, length and a changing code-unit read. Standard fixtures repeat one string. The changing-input fixture rotates four different strings and checks against independently escaped values. Import timings measure repeated requests after a successful load. These results cover this CPU and these loop shapes.

[Comparison runner](../bench/src/compare_html.blood) · [Changing inputs](../bench/fixtures/escape-varied.js) · [SIMD background](string-simd.md)

[Raw samples](../bench/results/html-imports.json) are grouped by case in Bun, before, after order. To repeat from the repo root with a saved baseline binary, run

```sh
bash tools/build.sh
mkdir -p build/bin
(cd bench && blood build -o ../build/bin/bench)
./build/bin/bench compare-html /path/to/before ./build/bin/bbun 30 100 > /tmp/html-imports.json
blood profile --bin ./build/bin/bbun --runs 11 --warmup 3 --no-checksum -- bench/fixtures/escape-profile.js
```
