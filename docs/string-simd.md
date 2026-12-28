# String SIMD in the Blood interpreter

Blood 0.0.22 recommends 32-byte loads and a bitmask on x86-64-v3
(`blood guide perf`). The Linux and Windows x64 targets both select v3.
[AVX2](https://cdrdv2-public.intel.com/843827/253665-sdm-vol-1-dec-24.pdf#page=369)
handles 32 bytes per vector. [Arm Neon](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Helium%20Programmers%20Guide/Introduction%20to%20Heliumpdf.pdf)
handles 16. Blood lowers the same source to two halves on Arm64.

[HTML scanning](../engine/src/html.blood) folds `<` and `>` with bit 1,
and `&` and `'` with bit 0. Double quotes take one more comparison.
On x64 this gives three YMM `vpcmpeqb` instructions and one `vpmovmskb`.
For inputs of at least 128 bytes, four or more hits in the first matching
32-byte block select the dense writer.

[String reads](../engine/src/string_scan.blood) count UTF-16 units by
subtracting continuation bytes and adding four-byte leaders. Charging
both units to the leader makes each block independent. A 32-byte block
can account for 33 units if it ends with a four-byte leader. Indexing
checks the count before skipping a block. Lone surrogates stay on the
interpreter's existing UTF-16 path.

## Initial scanner measurements

These measurements predate the [loop and writer changes](html-imports.md).
The current dense writer uses fixed-width stores for entities.

Median microseconds per call on macOS Arm64, 20 alternating pairs of
the same working tree before and after these changes, Blood 0.0.22.
The [fixture](../bench/fixtures/escape.js) reads length twice and samples
one character. The last two columns replace that checksum with a counter
to isolate escaping and interpreter overhead. Both variants check output
before timing. These figures apply only to this host.

| Input | Full before | Full after | Escape before | Escape after |
|---|---:|---:|---:|---:|
| Latin-1 plain | 272.9 | 29.7 | 18.8 | 13.4 |
| Latin-1 sparse | 294.8 | 34.6 | 22.6 | 17.4 |
| Latin-1 dense | 713.8 | 155.8 | 127.8 | 127.4 |
| Wide plain | 334.9 | 44.1 | 31.3 | 21.5 |
| Wide sparse | 378.5 | 77.8 | 54.9 | 40.2 |
| Wide dense | 739.4 | 161.4 | 134.1 | 134.4 |

To repeat with two saved binaries, run from the repository root.

```sh
dir=$(mktemp -d)
{ printf 'const fixtures='; cat bench/fixtures/html.json; echo ';'; cat bench/fixtures/escape.js; } > "$dir/full.js"
sed 's/total+=y.length+y.charCodeAt(i%y.length);/total+=1;/' "$dir/full.js" > "$dir/escape.js"
for script in "$dir/full.js" "$dir/escape.js"; do
  for i in $(seq 1 10); do
    for exe in ./before ./after ./after ./before; do
      echo "$script $exe $("$exe" "$script")"
    done
  done
done
```

Each array reports nanoseconds in fixture order. To inspect code generation,
repeat with `x86_64-pc-windows-msvc` and `aarch64-unknown-linux-gnu` as needed.

```sh
target=x86_64-unknown-linux-gnu
blood build --emit ir --target "$target" -o "$dir/$target"
for shard in $(rg -l '^define .*\.(html_escape|block_units)\$' "$dir/$target"/*.ll); do
  clang -target "$target" -O3 -S "$shard" -o "$shard.s"
  grep -E 'vpcmpeqb|vpmovmskb|popcnt|cmeq' "$shard.s"
done
```

## JSON and global regex

[Raw timings and fixture sources](../bench/results/string-scans.json) compare
the local build after the HTML and string changes above against the same
engine with the JSON and regex changes below. Blood 0.0.22 on macOS Arm64.
Four warmup pairs, then 100 pairs alternating AB and BA, fresh processes.
The timers exclude startup. Each row shows median milliseconds and the
number of pairs where the candidate was faster.

| Phase | Before | After | Time saved | Wins |
|---|---:|---:|---:|---:|
| Nested records, parse | 21.505 | 3.678 | 82.9% | 100 |
| Nested records, stringify | 32.866 | 8.248 | 74.9% | 100 |
| Nested records, create through checksum | 221.353 | 166.847 | 24.6% | 99 |
| Flat unique names, parse | 0.599 | 0.452 | 24.5% | 100 |
| Flat unique names, stringify | 0.267 | 0.258 | 3.4% | 71 |
| Mixed records, parse | 0.495 | 0.492 | 0.6% | 62 |
| Mixed records, stringify | 0.326 | 0.317 | 2.9% | 86 |
| Repeated name, parse | 0.220 | 0.220 | 0.1% | 54 |
| Repeated name, stringify | 0.133 | 0.136 | −2.6% | 30 |
| Regex, 100,000 matches | 4.132 | 1.358 | 67.1% | 100 |
| Regex, 1,000 sparse matches | 0.428 | 0.357 | 16.7% | 99 |
| Regex, absent separator | 0.078 | 0.072 | 7.7% | 92 |

The three 25,000-row workloads exercise different code. The repeated-name
writer still emits two digits per store. A trial with a text builder and two
separate byte writes cost 18% more over 30 pairs. The original writer stayed
in place. The 2.6% slowdown above was observed with that unchanged path.

The [pair parser](../engine/src/number_text.blood) uses a [32-byte scan](../engine/src/json_scan.blood)
for quotes, backslashes and controls. A little-endian word load checks four
digits at once. Shift and multiply operations combine them into two pairs
and then one integer. The scalar tail keeps the 15-digit limit and rejects
leading zeroes. Applying this to the repeated-name reader slowed it down in
the first trial, so that reader retains its scalar loop.

The largest JSON savings came from [sharing key order](../engine/src/json.blood)
for one level of nested objects and [reusing encoded labels](../engine/src/json_fields.blood).
The reader validates the entire document before publishing any records.
Each child has its own heap identity. The writer falls back before invoking
a getter or a custom serialization hook. The nested input still spends
65.2 ms creating rows and 89.8 ms reading them back.

The [regex scanner](../engine/src/regexp_runs.blood) handles global ASCII
matches consisting of two greedy ranges separated by a literal outside
both ranges. It also recognizes `\d+`. The scanner finds separators in
32-byte blocks, expands both runs, and limits the left edge to the end of
the previous match. Blood's wide byte search skips empty stretches.
The existing engine handles other patterns, flags, non-ASCII text and
custom execution hooks. The [differential tests](../tests/src/string_scans_tests.blood)
compare output with Bun.

### Process profiles

Separate `blood profile --bin BINARY --runs 7 --warmup 2 --no-checksum -- FIXTURE`
runs include startup and teardown. Timers make stdout variable. The fixtures
check their own results.

| Fixture | Retired instructions before / after | RSS before / after |
|---|---:|---:|
| Unique names | 73.33M / 70.65M | 13.3 / 13.3 MiB |
| Repeated name and regex | 138.95M / 64.05M | 21.3 / 20.2 MiB |
| Nested records | 3.669B / 2.736B | 356.6 / 213.2 MiB |

To repeat the timings, save both builds as `before` and `after` in the
repository root. The saved scripts preserve the flat and nested workloads
across benchmark changes. The nested fixture needs the input from
[the deterministic generator](../bench/fixtures/generate-nested.mjs).

```sh
python3 - <<'PY'
import hashlib, json, pathlib, statistics, subprocess, tempfile
data = json.loads(pathlib.Path('bench/results/string-scans.json').read_text())
columns = pathlib.Path('bench/fixtures/nested-input.json').read_bytes()
assert hashlib.sha256(columns).hexdigest() == data['nestedInputSha256']
with tempfile.TemporaryDirectory() as tmp:
    root = pathlib.Path(tmp)
    (root / 'nested-input.json').write_bytes(columns)
    for name, case in data['fixtures'].items():
        script = root / name
        script.write_text(case['source'])
        samples = [[], []]
        for i in range(data['warmupPairs'] + data['pairs']):
            for j in [i % 2, 1 - i % 2]:
                exe = ['./before', './after'][j]
                row = json.loads(subprocess.check_output([exe, script]))
                if case['checksum'] is not None:
                    assert row.pop() == case['checksum']
                if i >= data['warmupPairs']:
                    samples[j].append(row)
        for col, a, b in zip(case['columns'], *[zip(*rows) for rows in samples]):
            print(name, col, statistics.median(a), statistics.median(b))
PY
```

For the assembly check above, select `RangeRuns.collect`, `parse_pairs`
and `write_quoted` in the IR. Clang lowered the Blood IR for Linux and
Windows x64 to AVX2 `vpcmpeqb` and `vpmovmskb`. BMI1 `tzcnt` locates
the next hit and `blsr` clears it. Linux and macOS Arm64 emitted Neon
`cmeq` with `rbit` and `clz` for locating a set bit. Only macOS Arm64
was tested on hardware.

## Nested construction and property reads

[Raw timings and scripts](../bench/results/nested-properties.json) use a
fresh baseline. Between runs the working tree acquired compact parent and
child storage, plus a numeric loop planner. Both builds here include those
changes. The previous section's 166.8 ms result predates that baseline.

Blood 0.0.22, macOS Arm64. Four warmup pairs followed by 100 alternating
pairs with fresh processes. Times are medians in milliseconds. The main
fixture builds 25,000 parent and child pairs from shuffled input columns,
serializes and parses them, then reads all fields. Every run produced
checksum 3,898,291,333,121 and passed the identity checks.

| Phase | Before | After | Time saved | Wins |
|---|---:|---:|---:|---:|
| Array.from | 0.215 | 0.176 | 18.2% | 83 |
| JSON.stringify | 0.620 | 0.607 | 2.1% | 62 |
| JSON.parse | 0.950 | 0.785 | 17.3% | 96 |
| Field reads and checksum | 0.369 | 0.108 | 70.7% | 100 |
| Create through checksum | 2.162 | 1.676 | 22.5% | 99 |

[Construction](../engine/src/nested_records.blood) borrows each input column
once. Unsigned comparisons of the double bits exclude negative zero and
out-of-range values. The integer check still rejects fractions. Two
overlapping word loads check 8–16 byte strings. Strings of at least 32 bytes
use the JSON vector scanner. The nested parser reuses it and the four-digit
integer reader. Serialization code stayed unchanged in this pass.

String equality dominated reads. Blood's `std.bytes.eq` compares short
UTF-8 strings with overlapping word loads. The loop planner reads the
original parent order directly until a row is exposed or the array changes.
Numeric-only sums bypass text dispatch and preserve JS addition order.

| Separate controls | Before | After | Time saved |
|---|---:|---:|---:|
| Sum parent field, 25,000 rows | 0.047 | 0.026 | 44.4% |
| Sum parent and child fields | 0.054 | 0.032 | 40.1% |
| Compare child text against a changed column | 0.361 | 0.075 | 79.1% |
| Four numeric terms | 0.083 | 0.050 | 39.6% |
| Bind each row to a local, 5,000 rows | 10.805 | 8.031 | 25.7% |
| Ordinary object creation, 5,000 rows | 15.493 | 11.282 | 27.2% |
| Ordinary object reads, 5,000 rows | 15.455 | 10.660 | 31.0% |

The [ordinary evaluator](../engine/src/eval.blood) preallocates field
tables for static data literals. It handles own data properties and dense
numeric indices directly. Inherited properties, getters, holes and proxies
retain normal lookup. The ordinary control has a third child field and a
conditional in the loop, so it exercises that evaluator.

With three warmups and 11 measured runs, `blood profile --bin` reported
90.88M → 85.66M retired instructions for the main fixture. Process wall
time including input loading and startup was effectively flat at 7.42 →
7.45 ms. The ordinary control fell from 507.92M to 392.79M instructions,
39.16 to 31.55 ms wall time and 53.8 to 47.8 MiB RSS.

Use the reproduction script above with `nested-properties.json` in place
of `string-scans.json`. The raw data includes the exact JS for every case.
