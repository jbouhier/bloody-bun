# Application startup and module loading

30 December 2026 · macOS 27.2.1 arm64 · Apple M3 Pro · Blood 0.0.22 · Bun 1.5.0 · bbun 0.9.1 at `24d829b`

[Read the recommendations](README.md) · [Harness](measure.py) · [Bun comparison](process.csv) · [Loader counters](phases.csv) · [Scanner comparison](scanner.csv)

## Results

All times are median milliseconds from process launch through exit and output capture. Each row has two independent experiments. Compare the first pair of columns to evaluate Bun parity. Compare the second pair to isolate the scanner change. The baseline ran again in the second experiment.

| Case | Bun | bbun | bbun baseline | bbun + scanner | Time saved | Faster pairs / 100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Startup, print 42 | 8.67 | 3.77 | 3.55 | 3.58 | −0.8% | 46 |
| Hono API | 33.97 | 120.53 | 122.05 | 101.00 | 17.2% | 100 |
| SQLite | 10.95 | 4.43 | 4.06 | 4.02 | 1.0% | 56 |
| CLI | 11.04 | 5.42 | 5.33 | 5.11 | 4.3% | 71 |
| Stream | 9.24 | 3.89 | 3.73 | 3.73 | 0.2% | 51 |
| TypeScript invoice | 18.84 | 76.63 | 77.91 | 65.08 | 16.5% | 100 |
| Link editor | 9.33 | 3.91 | 3.90 | 3.91 | −0.4% | 44 |
| CSV inventory | 11.57 | 9.99 | 10.61 | 9.58 | 9.7% | 96 |
| Config merge | 12.06 | 11.18 | 11.78 | 11.02 | 6.4% | 88 |
| Checkout | 11.08 | 15.83 | 16.57 | 14.35 | 13.4% | 99 |
| Renewal reminders | 12.24 | 14.44 | 14.92 | 14.50 | 2.8% | 84 |
| Contact cleanup | 19.31 | 54.69 | 56.33 | 51.46 | 8.6% | 100 |
| Legacy redirects | 10.45 | 6.32 | 6.35 | 6.04 | 4.8% | 88 |
| HTML report | 10.33 | 4.60 | 4.35 | 4.34 | 0.2% | 54 |
| Event deduplication | 9.88 | 4.46 | 4.25 | 4.18 | 1.7% | 61 |
| Session cookie | 10.23 | 5.63 | 5.61 | 5.47 | 2.5% | 72 |
| Load hono | 12.69 | 9.12 | 9.35 | 7.83 | 16.3% | 100 |
| Load zod | 25.17 | 82.86 | 83.34 | 65.21 | 21.7% | 100 |
| Load semver | 14.33 | 21.52 | 21.49 | 20.37 | 5.2% | 99 |
| Load validator | 19.24 | 52.20 | 53.14 | 48.25 | 9.2% | 100 |
| Repeat exact | 10.34 | 4.55 | 4.32 | 4.31 | 0.2% | 46 |
| Repeat extensionless | 10.57 | 17.78 | 17.97 | 18.09 | −0.7% | 42 |
| Repeat package | 11.35 | 30.58 | 30.40 | 30.53 | −0.4% | 49 |

The scanner improved Hono p95 from 126.72 to 105.40 ms and invoice p95 from 81.37 to 67.68 ms. Splitting by which executable ran first gave 17.2% and 17.3% median savings on Hono, 17.3% and 16.2% on invoice. Small changes on the startup and repeated lookup controls had mixed signs or pair counts close to 50. Treat those as inconclusive.

## What the loader does

A third build with [counters](loader.patch) measured the existing engine. Each entry below is a median over 30 fresh processes. Times in ms. Each share is the median of per-run fractions.

| Case | Resolutions | JS/TS parses | Run | Resolve and read | Tokenize | Parse | Register | Tokenize + parse share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hono API | 242 | 171 | 111.95 | 4.87 | 24.68 | 17.97 | 3.34 | 38.1% |
| TypeScript invoice | 95 | 95 | 67.99 | 1.64 | 15.57 | 11.57 | 2.15 | 39.7% |
| Contact cleanup | 257 | 113 | 49.10 | 4.63 | 5.90 | 4.81 | 0.81 | 21.7% |
| Load zod | 95 | 95 | 73.73 | 2.16 | 21.12 | 15.25 | 2.92 | 49.2% |
| Load semver | 118 | 47 | 16.75 | 2.03 | 1.55 | 1.45 | 0.26 | 17.9% |
| Repeat exact | 1 | 1 | 0.88 | 0.03 | <0.01 | <0.01 | <0.01 | 0.8% |
| Repeat extensionless | 1,001 | 1 | 14.24 | 13.03 | <0.01 | <0.01 | <0.01 | 0.05% |
| Repeat package | 1,001 | 1 | 26.60 | 25.36 | <0.01 | <0.01 | <0.01 | 0.03% |

`run_ns` covers [run_with_io](../../bbun/src/client_io.blood), after the entry file is parsed and the VM is initialized. Resolution counters cover successful local and package lookups in `Vm.load`, including file reads. Parse counters cover scripts processed in `Vm.load_file`, including built-in JS adapters. The populations can differ. Tokenize includes `new_parser` and strict prologue detection. Parse includes mode selection and `parser.block`. Register covers `register_tree`. Remaining time includes evaluation, allocations, I/O and cleanup within the run. Independent medians need not sum to the total. Counter overhead applies only to this table.

The repeat probes load one 29-byte CommonJS file once, then require it 1,000 more times and check object identity. An exact filename hit uses the live module record. The other two paths resolve 1,001 times and return 29,029 source bytes to the loader, even though each parses once. These probes time the full process. The [existing import benchmark](../../bench/src/warm.blood) measures warm calls with explicit extensions inside one process.

## Method and limits

- Python `perf_counter_ns`, sequential fresh processes, alternating order per pair. Five discarded warmup pairs per case. Kept 30 Bun vs bbun pairs and 100 baseline vs scanner pairs. The counters use five discarded runs plus 30 measured runs per case.
- All 15 [app fixtures](../../tools/test-compat.py) ran unchanged. The four load probes each use CommonJS `require` and print the export type. The invoice uses ES imports, which can select different package files. Timings for individual packages cannot be added to predict an app.
- Each experiment used a clean Bun install from [bun.lock](../../tests/compat/bun.lock) with scripts disabled and direct versions checked. Both runtimes used the same tree. Runs required exit 0 and identical nonempty stdout. Filesystem caches could be warm.
- Savings equal `100 × (1 − candidate median / baseline median)` before rounding. P95 is the 95th ordered value of 100. The fixture count gives each app one vote. It says nothing about the frequency of these workloads in the field.
- One Mac, one toolchain, one revision. These are short scripts and in-process app requests. Production throughput, memory, binary size and network latency are separate measurements. No site results were regenerated.

## Compatibility probes

[Source](probes.py) · [All 295 observations](probes.csv)

Each probe creates its own fixtures locally. There are nine extensions, 36 unordered pairs, two ways to request a module and two locations. Each pair has its own basename. Both files export their extension, so stdout identifies the file that won. The same inputs also go through each runtime’s bundler, using Bun’s `--target=bun`. Each engine executes its own output. The results below count differences against Bun 1.5.0.

| Request | Local source | Local bundle | Inside node_modules, source | Inside node_modules, bundle |
| --- | ---: | ---: | ---: | ---: |
| CommonJS require | 21/36 | 21/36 | 11/36 | 11/36 |
| ES import | 22/36 | 24/36 | 11/36 | 16/36 |

The direct runs selected different files in 65 of 144 deliberate collisions. The bundled runs differ in 72 of 144 output values. A bundle can select a different file, return the wrong export, or both. These counts overlap. They describe the constructed cases only.

The pairwise winners give this order, highest priority first. Each row is a strict order across these nine extensions with the settings tested. Index files, explicit extensions, package exports and custom configuration need separate coverage.

| Context | Observed order |
| --- | --- |
| Bun local require | `.tsx .ts .jsx .cts .cjs .js .mjs .mts .json` |
| Bun local import | `.tsx .jsx .mts .ts .mjs .js .cts .cjs .json` |
| Bun dependency require | `.jsx .cjs .js .mjs .mts .tsx .ts .cts .json` |
| Bun dependency import | `.mjs .jsx .mts .js .cjs .tsx .ts .cts .json` |
| bbun, all four | `.js .mjs .cjs .ts .mts .cts .jsx .tsx .json` |

The dependency entry lives in `node_modules/fixture` and requests relative siblings. This isolates location from package metadata. The tests use `.cjs` entries for require and `.mjs` entries for import. For the local cases I separately repeated each mode from `.js`, `.ts`, `.mjs` and `.cjs` entries. The choices held across those entry suffixes.

The last seven observations isolate default import interop, same-process file creation, a 5 ms test deadline and fake timers. Both the unmodified build and the scanner build produced the same CSV, including the same gaps. This research script reports differences and exits successfully when the comparison completes. A future CI test should require matching outputs for each fixed case.

```sh
python3 research/runtime/probes.py build/bin/bbun > build/probes.csv
```

## Virtual clock experiment

This Kotlin-style scheduler check passed with Blood 0.0.22 and the existing bbun timer queue. It advances time explicitly and inspects the next deadline before taking an interval. It verifies the native queue, leaving JS fake timer support as separate work.

Save as `bbun/src/clock_research_tests.blood` in a scratch build and run `blood test -k "research clock"`.

```blood
namespace bbun

test "research clock re-arms an interval under virtual time" {
    provide {std.sys.Clock.Test} {
        let q = TimerQueue {}
        let id = q.add(Timer {
            callback: .Undefined, args: [], due: std.sys.Clock.now() + 10000000, repeat: 10000000
        })
        std.sys.Clock.Test.advance(std.time.millis(9))
        assert q.next_due() > std.sys.Clock.now()
        std.sys.Clock.Test.advance(std.time.millis(1))
        assert q.next_due() == std.sys.Clock.now()
        let _ = q.take() ?? { assert false; return }
        assert q.deadline(id) == 20000000
        q.cancel(id)
        assert q.next_due() == std.u64.MAX
    }
}
```

## Application bundles

The [baseline](bundles.csv) and [loop experiment](loop.csv) use the same locked dependencies, fixture arguments and source reference. For each app the harness runs the source on both engines, builds with Bun targeting Bun and with bbun using its default output, then runs each bundle on both engines. A pass requires exit 0 and stdout identical to Bun running the source. A build failure counts against both target runtimes. The output runs beside the installed dependencies, so this checks behavior and leaves standalone packaging for a separate test.

The [loop patch](loop.patch) was tested independently from the [scanner patch](scanner.patch). Only the loop experiment changed the application bundle results. In separate manual checks I exercised `let`, `var`, `const`, an uninitialized binding, array and object destructuring, a captured loop variable, nested loops and a multi-declaration outside a loop. Both engines ran all nine generated bundles with the same stdout as Bun running the originals.

## Reproduce on macOS or Linux

Start from `24d829b` with this directory present and the [build prerequisites](../../docs/getting-started.md) installed. Each patch goes into its own scratch copy. The scanner and instrumentation builds must stay separate.

```sh
set -eu
blood pkg fetch
python3 tools/prepare-sqlite.py
mkdir -p build
work=$(mktemp -d "$PWD/build/runtime-study.XXXXXX")
blood build -o "$work/base"
for variant in loader scanner loop
do
  dir="$work/$variant"
  mkdir -p "$dir/.blood"
  cp -R bbun sqlite package.blood package.lock workspace.blood "$dir/"
  cp -R .blood/pkgs "$dir/.blood/"
  patch -d "$dir" -p1 < "research/runtime/$variant.patch"
  (cd "$dir" && blood build -o bbun-study)
done
python3 research/runtime/measure.py "$work/base" > "$work/process.csv"
python3 research/runtime/measure.py "$work/base" --bundles > "$work/bundles.csv"
python3 research/runtime/measure.py "$work/loop/bbun-study" --bundles > "$work/loop.csv"
python3 research/runtime/probes.py "$work/base" > "$work/probes.csv"
(cd tests && BBUN="$work/loop/bbun-study" blood test -k 'build:')
python3 research/runtime/measure.py --profile "$work/loader/bbun-study" > "$work/phases.csv"
python3 research/runtime/measure.py --baseline "$work/base" --pairs 100 \
  "$work/scanner/bbun-study" > "$work/scanner.csv"
```

## Scanner verification

The scanner build passed **103,970 of 103,970 scenarios** in 54,111 files at [Test262 revision 3bdf15a6](https://github.com/tc39/test262/tree/3bdf15a6e251c469fea90cc613486b84272785a7) on macOS ARM64. The uncached run used three workers with a 120-second timeout per scenario. It included 45,015 language, 47,703 built-in, 6,872 Intl, 2,791 staging, 1,353 Annex B and 236 harness cases. This run covers the scanner patch alone.

The scanner build passed 100 fixed JS cases, 100 package probes and 15 source applications. It also passed the 24 ECMAScript, 32 conformance and 6 build integration tests selected below. The [bundle comparison](bundles.csv) and [focused probes](probes.csv) produced byte-identical CSV reports for the original and scanner builds. Both builds exhibit the same gaps.

Use the [pinned Test262 checkout](../../bbun/README.md#test262). The package comparison below uses an isolated copy of the fixtures. Running these checks separately keeps their CPU load out of the timings.

```sh
mkdir -p "$work/scanner/tests" "$work/scanner/build/bin"
cp -R tests/fuzz "$work/scanner/tests/"
cp "$work/scanner/bbun-study" "$work/scanner/build/bin/bbun"
(cd "$work/scanner" && bun tests/fuzz/run.mjs)
mkdir "$work/compat"
cp tests/compat/*.cjs tests/compat/*.mjs tests/compat/*.ts \
  tests/compat/package.json tests/compat/bun.lock "$work/compat/"
(cd "$work/compat" && bun install --frozen-lockfile --ignore-scripts)
export BBUN="$work/scanner/bbun-study"
(cd tests && blood test -k 'ecmascript:' && blood test -k 'conformance:' && blood test -k 'build:')
python3 - "$work/compat" <<'PY'
from pathlib import Path
import runpy
import sys
folder = Path(sys.argv[1])
runpy.run_path("tools/test-compat.py")["check"]({"bun": folder}, folder / "matrix.md")
PY
(cd tests && blood build -o "$work/test262")
REPORT="$work/scenarios.jsonl" JOBS=3 "$work/test262"
```
