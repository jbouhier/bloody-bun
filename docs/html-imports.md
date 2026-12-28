# HTML escaping and cached imports

On an Apple M3 Pro, short plain HTML started roughly 103× behind Bun. A control loop that skipped escaping but kept the string reads still took about 1.9 µs per iteration. The biggest cost was interpreting the loop.

The [numeric loop planner](../engine/src/string_loops.blood) now handles local string reads and guarded native escaping. It calls the escaper each iteration, reuses UTF-16 length and short wide code units for stable strings, and rechecks indexed inputs each time. A missing or non-string element resumes ordinary evaluation at that iteration. The [scanner](../engine/src/html.blood) filters 128 bytes at a time on clean prefixes and uses fixed-width entity writes for dense markup. Exact local module cache hits skip the filesystem and read the current exports.

The three-loop [profile](../bench/fixtures/escape-profile.js) produced checksum 1,112,000 in both builds. Across 11 process runs after three warmups, median wall time fell from 33.65 ms to 2.85 ms. Retired instructions fell from 515.89 million to 30.45 million and allocations from 143,800 to 3,800. These figures include process startup.

## Final build comparison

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
(cd bench && blood build -o ../build-bench)
./build-bench compare-html /path/to/before ./bbun 30 100 > /tmp/html-imports.json
blood profile --bin ./bbun --runs 11 --warmup 3 --no-checksum -- bench/fixtures/escape-profile.js
```
