# npm compatibility

From the repository root with a built bbun, run `python3 tools/test-compat.py --install --matrix tests/compat/matrix.md` to refresh the [matrix](matrix.md). Without `--matrix`, results go to `build/reports/compat.md`. Without `--install`, the runner uses the existing Bun install in this directory.

Each installer gets a clean directory, its own lock and the same manifest. The runner checks manifest and lock bytes, direct versions and process output. Bun on the Bun install supplies the expected output for every column. Each package row covers the expression in `probes.json`. Each app row covers a fixture in this directory.

All 207 probes and 30 app fixtures are required. The checked-in snapshot uses Bun 1.5.0 and the integration build on Blood 0.0.28 on macOS ARM64. Each probe tests one usage of the pinned package. For example, the jose probe decodes a JWT payload. It makes no claim about verifying signatures.

Both bundlers build each app in a temporary output directory. Both runtimes execute each artifact. Every result must match Bun running the source in the Bun install, including CLI arguments. A build error, failed process or output difference fails the job. The bbun install runs `bbun ci`.

## Known gaps outside this matrix

The jsonc-parser source probe passes. Bun 1.5.0's bundle of the CommonJS fixture retained a relative import of `./impl/format` and could not run standalone on either engine. The configuration comparison fixture uses JSON5.
