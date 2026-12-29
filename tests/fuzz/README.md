# Conditional sums

From the repository root, build bbun and run both engines against the same cases.

```sh
bash tools/build.sh
./build/bin/bbun --version
./build/bin/bbun tests/fuzz/conditional-sums.js
bun tests/fuzz/conditional-sums.js
```

Each case adds only values greater than zero. The script prints each passing
sum and throws on the first difference from the hand-calculated expectation.

| Case | Calculation | Expected |
| --- | --- | ---: |
| Empty | No terms | 0 |
| None positive | No terms | 0 |
| All positive | 1 + 2 + 4 | 7 |
| Alternating | 5 + 8 | 13 |
| Repeated positives | 6 + 6 | 12 |
| Last positive | 1 | 1 |

On macOS arm64, bbun 0.9.0 built from `13ccd7c` with Blood 0.0.22 and
Bun 1.5.0 each passed all six cases. Both printed the sums shown above.
