# JavaScript conformance

## Seeded differential tests

Run from the repository root after setup.

```sh
task build
task fuzz                          # seeds 0..99
task fuzz -- --seed 1842           # one program
task fuzz -- --seed 500 --count 25 # seeds 500..524
task stress                        # seeds 0..4095
task stress -- --seed 4096         # next 4096
```

Each unsigned 32-bit seed generates one bounded program. Seeds cycle through
numeric loops, coercion, Unicode, regular expressions and promise ordering.
Each program runs in fresh Bun and bbun processes with a five-second limit.
Set `BBUN` to test a different executable matching the manifest version.

The runner compares exit outcomes and stdout with CRLF normalized. Programs
print caught exception names. On the first difference the runner prints the
seed, greedily removes inputs while preserving a mismatch with the same exit
outcome, prints the reduced source and both results, then exits nonzero.
Timeouts skip reduction. Replay the original seed at the same commit. Confirm
the expected behavior before adding the reduced case to the runtime tests.

## Bounded Promise checks

```sh
bun tests/fuzz/promise-states.mjs           # all three models
bun tests/fuzz/promise-states.mjs A         # replay stale rejection during adoption
bun tests/fuzz/promise-states.mjs FRP-2021-10
bun tests/fuzz/promise-states.mjs +xcr
```

The runner compares Bun and bbun separately against each model. It batches
64 independent traces per process and splits failures to isolate a replay.
A zero-delay timer reads the logs after the microtask queue drains.

- **Lifecycle** covers all 11,111 sequences of zero through four actions.
  `F/R` fulfill or reject, `T` subscribes, `M` queues a marker, `D/E` queue
  fulfillment or rejection, `S` resolves to self and `G` throws from the
  then getter. `A/B` adopt a thenable that tries the stale resolver pair
  before fulfilling or rejecting through the fresh pair.
- **Groups** covers 408 scenarios for each of `all`, `any`, `race` and
  `allSettled`. The three fields encode source states, input indices and
  late settlement order. Lowercase `f/r` settle before subscription,
  uppercase `F/R` settle afterwards and `P` stays pending. The suite includes
  empty, singleton, reordered and repeated inputs.
- **Chains** covers 1,640 sequences starting fulfilled (`+`) or rejected
  (`-`) with up to three handlers. `t/x` return or throw in then, `c/y`
  return or throw in catch, `p/q` return a fulfilled or rejected promise
  from either branch, and `f/g/r` fulfill, throw or reject in finally.

## Native stress tests

`task stress:native` runs the root Blood tests separately under ASan, UBSan,
and guard pages for overflow and underflow. Filter with
`task stress:native -- -k 'last removal'`. These optional local checks run
independently of the JS differential suite and release workflows.

## 100 fixed JavaScript conformance cases

Run from the repository root with Bun 1.5.0 and the [pinned Blood compiler](../../mise.toml).

```sh
bash tools/build.sh
bun tests/fuzz/run.mjs
```

The runner checks both runtime versions and uses the worktree's bbun binary.
It runs the six conditional sums together, then runs each of the other 94
cases in a fresh process with a five-second timeout. Each case has a fixed
expected result. Any mismatch makes the command exit with status 1.

## Local results

macOS ARM64 after integrating the URL pathname fix and guarded loop assignments.

| Group | Bun 1.5.0 | bbun main |
| --- | ---: | ---: |
| Conditional sums | 6/6 | 6/6 |
| Control flow | 12/12 | 12/12 |
| Arrays and sparse slots | 16/16 | 16/16 |
| Strings and Unicode | 16/16 | 16/16 |
| Numbers and coercion | 16/16 | 16/16 |
| URL setters | 18/18 | 18/18 |
| Exceptions | 8/8 | 8/8 |
| Async ordering and promises | 8/8 | 8/8 |
| **Total** | **100/100** | **100/100** |

## URL pathname regression

The [405-case matrix](url-pathname.js) covers trailing spaces with five base paths, three queries and three fragments. Run `bun tests/fuzz/url-pathname.js` and `./build/bin/bbun tests/fuzz/url-pathname.js`. Both passed all 405 on macOS after integrating the pathname setter fix. Encoding spaces before the URL is parsed preserves trailing spaces when the query and fragment are absent.

Assigning one ASCII space to `pathname` on `https://example.org/a` yields
`"/%20"` on both runtimes. Both return `"/%20"` on
`https://example.org/start?q=1#old`. Both inputs are in the suite.

```sh
for engine in bun ./build/bin/bbun; do
  "$engine" -e 'const u=new URL("https://example.org/a"); u.pathname=" "; console.log(JSON.stringify(u.pathname))'
done
```

## Conditional sums

Run the original six cases separately with `bun tests/fuzz/conditional-sums.js`
or `./build/bin/bbun tests/fuzz/conditional-sums.js`. Each sums only positive
values and throws on the first difference from the hand-calculated result.

| Case | Calculation | Expected |
| --- | --- | ---: |
| Empty | No terms | 0 |
| None positive | No terms | 0 |
| All positive | 1 + 2 + 4 | 7 |
| Alternating | 5 + 8 | 13 |
| Repeated positives | 6 + 6 | 12 |
| Last positive | 1 | 1 |

## Generated module graphs

Run `python3 tests/fuzz/modules.py build/bin/bbun --check` for 391 deterministic comparisons with Bun. The corpus covers every pair of nine extensions across two locations, two loading modes and source versus bundle, all 24 orderings of four export conditions in each mode, CommonJS default imports, a file appearing during execution, test deadlines and fake timers. A difference exits 1. For a regression, reduce the named pair or condition order to a small integration fixture.
