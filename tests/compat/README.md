# npm compatibility

From the repository root with a built bbun, run `python3 tools/test-compat.py --install --matrix tests/compat/matrix.md` to refresh the [matrix](matrix.md). Without `--matrix`, results go to `build/reports/compat.md`. Without `--install`, the runner uses the existing Bun install in this directory.

Each installer gets a clean directory, its own lock and the same manifest. The runner checks manifest and lock bytes, direct versions and process output. Bun on the Bun install supplies the expected output for every column. Each package row covers the expression in `probes.json`. Each app row covers a fixture in this directory.

All 100 probes and 15 app fixtures are required. The checked-in snapshot uses Bun 1.5.0 and the development build after 0.9.1 on macOS ARM64. Each probe tests one usage of the pinned package. For example, the jose probe decodes a JWT payload. It makes no claim about verifying signatures.
