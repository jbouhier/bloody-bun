# 100 fixed JavaScript conformance cases

Run from the repository root with Bun 1.5.0 and Blood 0.0.28.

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
