# Conditional sums

Run from the repository root with Bun and bbun on your PATH.

```sh
bun tests/fuzz/conditional-sums.js
bbun tests/fuzz/conditional-sums.js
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

Local run on macOS arm64 passed all six cases on Bun 1.5.0 and installed
bbun 0.6.9. The checkout at ca63821 declares bbun 0.9.0. To check a local
build, run `./build/bin/bbun tests/fuzz/conditional-sums.js`.
