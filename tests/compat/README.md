# npm compatibility

From the repository root with a built bbun, run `python3 tools/test-compat.py --install --matrix tests/compat/matrix.md` to refresh the [matrix](matrix.md). Without `--matrix`, results go to `build/reports/compat.md`. Without `--install`, the runner uses the existing Bun install in this directory.

Each installer gets a clean directory, its own lock and the same manifest. The runner checks manifest and lock bytes, direct versions and process output. Bun on the Bun install supplies the expected output for every column. Each package row covers the expression in `probes.json`. Each app row covers a fixture in this directory.

The snapshot used Bun 1.5.0 and bbun 0.9.0 on macOS. All apps and 96 package probes are required. Bun failures always fail the run. Four bbun probes remain exploratory on either install.

| Package | Observed bbun error |
| --- | --- |
| he | Unsupported or invalid regular expression |
| jose | Expected a function |
| require-from-string | Cannot resolve module |
| resolve-from | Cannot resolve module |

Remove a package from `EXPLORATORY` in `tools/test-compat.py` once it passes on both installs.
