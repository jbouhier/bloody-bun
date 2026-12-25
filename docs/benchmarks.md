# Reproduce the benchmark

From the repository root with Blood 0.0.22 and Bun installed, run

```sh
(cd native && bun install --ignore-scripts --frozen-lockfile)
blood pkg fetch
bash tools/build.sh
bun bench/run.ts
bun bench/packages.ts
bun bench/escape.ts /path/to/v0.6.8/bbun
bun bench/escape.ts /path/to/v0.6.8/bbun --boundary
bun bench/modules.ts /path/to/v0.6.8/bbun
bun bench/bundles.ts /path/to/v0.6.8/bbun
bun bench/report.ts
cd site
bun install --frozen-lockfile
bun run build
bun run preview
```

Open the URL printed by Astro. Use Node 22.23.4 or newer for the site. Run `bun run dev` to edit it.

[Runner](../bench/run.ts) · [Raw milliseconds and input scripts](../site/public/results.json)

The harness spawns a fresh process per sample. Six cases pass JavaScript through `-e`. The ESM and TypeScript cases pass the same entry file to each CLI, including dependency resolution, disk reads and transpilation. Each pair alternates which runtime starts first. We discard five warmups per runtime per case and retain all 100 measured pairs. A nonzero exit, empty result or stdout mismatch stops the run.

The build script uses the same macOS JIT entitlement as the release. Run with the default environment. To check the active engine options separately, run `JSC_dumpOptions=2 bbun -e '1' 2>&1 | grep -E 'useJIT=|forceMiniVMMode='`. Both reported true on the benchmark machine. The runner passes the same environment to both CLIs.

Wall time covers process launch through exit and output capture. Median averages sorted samples 50 and 51. P95 uses sample 95. Mean includes every observation. The chart rescales to the largest value for each statistic.

These results describe one machine under normal desktop load. OS caches can be warm. Bun ships a larger runtime and its own JavaScriptCore build. The experiment measures short CLI jobs. It cannot isolate language performance or predict server throughput.

## Package operations

[Runner](../bench/packages.ts) · [Local registry](../bench/registry.ts) · [Raw samples](../site/public/packages.json)

Each sample creates a fresh project, home and cache. A loopback npm registry serves two generated tarballs, one direct dependency and one leaf. Both CLIs use the same registry and fixtures. There are 100 retained pairs per operation, five discarded warmup pairs and alternating execution order. Only the command is timed. Each sample checks the exit status, installed versions or removal before deleting the temporary project.

- Fresh install starts with a manifest and empty cache.
- Cached restore starts after an untimed install and removal of node_modules. The cache and lockfile remain.
- Add starts with an empty project manifest.
- Remove starts with an untimed install. Both packages must disappear.
- Update starts with 1.0.0 installed. The fixture changes the range to ^1.0.0 and checks for 1.1.0.

The median is the average of sorted samples 50 and 51. The site also reports the arithmetic mean and the 95th sorted sample. Each comparison uses unrounded times.

Results include process startup, filesystem work and any local HTTP requests. bbun uses Blood HTTP on loopback and macOS libcurl for HTTPS. The benchmark excludes public npm, TLS setup and internet latency. Larger graphs and lifecycle scripts need separate measurements.

Both CLIs use their default write settings. bbun buffers the lockfile and ownership marker and requests an ordered flush for manifest edits. See [write durability](runtime.md) for the tradeoff and the optional `BBUN_SYNC=stable` setting.

## Media and browser checks

Build `./bbun` first, then run `bun run media` in `site/` before rebuilding the site.
[media.blood](../site/media.blood) generates the logo, social cards, sound effect,
trailer, README preview GIF and terminal screenshot. It uses the original mascot
and mono PCM samples in `site/assets/`, the benchmark results and live CLI output.
Node and Playwright rasterize Blood's SVGs in Brave on macOS. Set `CHROME_PATH`
for another Chromium executable. FFmpeg with libx264 encodes the video and GIF.

With the preview running at http://127.0.0.1:4321, run `node verify.mjs` inside site to check both viewport sizes, chart controls, script disclosure and playback.

## Single-file builds

Run `bun bench/bundles.ts /path/to/v0.6.8/bbun` after building both versions
with identical toolchain settings. Each [graph](../bench/bundle-graphs.ts)
uses a fresh directory. The linear control contains 32 TypeScript files
and an entry. The other fixtures add one shared file imported by all 32
branches via a local request, a package export or a mix of spellings.

The timer covers process startup, bundling to a new app.js and exit. After
timing, execute every bundle on Bun and check the numeric result. Also
compare both bbun versions byte for byte. Delete the output before the next
trial. The binaries cycle through six orders, discarding five rounds and
retaining 100 per CLI per graph. Filesystem caches can be warm. These small
graphs measure single-file CLI latency. Bun and bbun emit different code
and support different sets of optimizations.

Run `bun bench/bundle-probe.ts` with the v0.6.5 tag available locally to
count parser calls and input bytes in temporary instrumented builds.
The timed binaries have no counters.

## Repeated module loads

Build v0.6.8 in a separate checkout using the same Blood version and build
settings. Run `bun bench/modules.ts /path/to/v0.6.8/bbun`. Each case runs in
its own process. Bun, the previous bbun and the candidate rotate through all
six orders. Discard five rounds and keep 100 matched trials. Resolve and
check the module's value once, then time 128 requests for the same specifier
from the same parent. Include the identity comparison, loop and promise
await for dynamic import. Divide elapsed nanoseconds by 128 before computing
the median. The [fixtures](../bench/module-fixtures.ts) cover JS with a nested
JSON dependency, JSON alone, TypeScript and dynamic ESM. These results do
not predict cold imports or high-cardinality graphs.

The independent [probe](../bench/module-probe.ts) builds temporary instrumented
copies. Run `bun bench/module-probe.ts` at 679e869 with v0.6.3 available locally.
It swaps only the bootstrap source and measures the loader's JSON length in
UTF-16 code units. Absolute paths can change these lengths. No probe is present
in the timed builds.

## Warm HTML calls

Build bbun in the current checkout and a separate checkout of 9331b27 (v0.6.8)
with the same Blood compiler and build settings. From the current checkout run
`bun bench/escape.ts /path/to/old/checkout/bbun` followed by `bun bench/report.ts`.
See [optimization notes](performance.md).

Each trial starts Bun, the old bbun and the new bbun in rotating order across
six permutations. Discard five trials. The runner writes three files. In `escape.json` each process runs all eight
fixtures in the original order. In `escape-reverse.json` each process runs the
same inputs in reverse. In `escape-isolated.json` each process runs only one
fixture. The README and site default to isolated timings to remove cross-case
effects. The shared-process results show how sensitive the tests are to order.
[See the breakdown](html-profile.md). Compare every output to a scalar JS reference before timing.
Warm one batch, then time one batch with Bun.nanoseconds, including the loop,
length and a sampled character read. Divide by the batch count. Each median
uses 100 batch averages. The measurements exclude process startup and include
the JS binding. Latin-1 fixtures use ASCII. UTF-16 fixtures include non-Latin
characters. See [the runner](../bench/escape.ts) for exact inputs and counts.


## Short strings

Run `bun bench/escape.ts /path/to/v0.6.8/bbun --boundary`. Each of 14
additional fixtures gets a fresh process, an output check, a warm batch and
a timed batch of 5,000 calls. Results are separate from the eight original
inputs. Counts are UTF-16 code units. ASCII and wide strings use the same
lengths on each side of the 16 and 32 unit cutoffs. The last fixture uses
non-ASCII characters whose low bytes equal HTML metacharacters.

The long-input control uses `bun bench/escape.ts /path/to/v0.6.6/bbun --plain`.
It repeats both long plain fixtures in fresh processes, first with 24
calls per batch and then with 256. The results go to `bench/escape-plain.json`.
