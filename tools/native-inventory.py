"""Review package authority and native backend changes as a checked-in diff."""
from pathlib import Path
import argparse
import difflib
import json
import re

root = Path(__file__).resolve().parents[1]
baseline = root / "tests/compat/native.json"
parser = argparse.ArgumentParser()
parser.add_argument("--update", action="store_true")
options = parser.parse_args()
packages = {}
for block in (root / "package.lock").read_text().split("LockedDep {")[1:]:
    if "allow_ffi: true" in block:
        name = re.search(r'name: "([^"]+)"', block)[1]
        packages[name] = re.search(r'hash: "([^"]+)"', block)[1]
calls = {}
for source in sorted((root / "bbun/src").glob("*.blood")):
    symbols = sorted(set(re.findall(
        r"\b(?:std\.crypto|crypto\.awslc|tls\.awslc|crypto\.argon2|crypto\.hmac|tls\.Tls|tls\.io)\.[\w.]+",
        source.read_text(encoding="utf-8"))))
    if symbols:
        calls[source.name] = symbols
# Retain the dependency name and callback list on multiline declarations.
# The inner braces cover a local .Path source inside a Dep.
grants = []
for file in ["workspace.blood", "package.blood", "sqlite/package.blood"]:
    source = (root / file).read_text()
    for block in re.findall(r"\b(?:Grant|Dep|Ffi)\s*\{(?:[^{}]|\{[^{}]*\})*\}", source):
        if block.startswith(("Grant", "Ffi")) or "allow_ffi" in block or "allow_callbacks" in block:
            grants.append([file, " ".join(block.split())])
document = dict(ffi=packages, grants=grants, symbols=calls)
if options.update:
    baseline.write_text(json.dumps(document, indent=2) + "\n")
else:
    expected = json.loads(baseline.read_text())
    if document != expected:
        lines = lambda value: json.dumps(value, indent=2).splitlines()
        print("\n".join(difflib.unified_diff(lines(expected), lines(document), lineterm="")))
        raise SystemExit("Review native dependencies, then run python3 tools/native-inventory.py --update")
    print(f"Verified {len(packages)} FFI dependencies and {len(calls)} source files")
