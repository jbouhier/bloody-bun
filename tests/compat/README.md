# npm compatibility

From the repository root with a built bbun, run `python3 tools/test-compat.py --install --matrix tests/compat/matrix.md` to refresh the [matrix](matrix.md). Without `--matrix`, results go to `build/reports/compat.md`. Without `--install`, the runner uses the existing Bun install in this directory.

Each installer gets a clean directory, its own lock and the same manifest. The runner checks manifest and lock bytes, direct versions and process output. Bun on the Bun install supplies the expected output for every column. Each package row covers the expression in `probes.json`. Each app row covers a fixture in this directory.

All 200 probes and 30 app fixtures are required. The checked-in snapshot uses Bun 1.5.0 and the integration build on Blood 0.0.28 on macOS ARM64. Each probe tests one usage of the pinned package. For example, the jose probe decodes a JWT payload. It makes no claim about verifying signatures.

Both bundlers build each app in a temporary output directory. Both runtimes execute each artifact. Every result must match Bun running the source in the Bun install, including CLI arguments. A build error, failed process or output difference fails the job. The bbun install runs `bbun ci`.

## Known gaps outside this matrix

During expansion on macOS ARM64, the following additional operations differed from Bun 1.5.0. Keep them as future regression targets. The matrix covers only the pinned operations above.

| Package | Operation |
| --- | --- |
| ansi-styles 4.3.0 | Read the opening sequence from `red.open` |
| chalk 4.1.2 | Format a green string with a level 1 instance |
| glob-parent 6.0.2 | Extract the parent of `src/**/*.ts` |
| cookie-signature 1.2.2 | Sign a cookie value with Node's HMAC API |
| http-errors 2.0.0 | Construct a 404 error with stack capture |
| wrap-ansi 7.0.0 | Wrap `foo bar` at four columns |
| log-symbols 4.1.0 | Read the success symbol |

The jsonc-parser source probe passes. Bun 1.5.0's bundle of the CommonJS fixture retained a relative import of `./impl/format` and could not run standalone on either engine. The configuration comparison fixture uses JSON5.
