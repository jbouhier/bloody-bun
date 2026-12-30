"""Prepare SQLite and embed local, non-sensitive build identifiers."""
from pathlib import Path
import json
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, ROOT / "tools/prepare-sqlite.py"], cwd=ROOT, check=True)
compiler = subprocess.check_output(["blood", "--version"], text=True).strip().split(" (")[0]
version = re.search(r'version: "([^"]+)"', (ROOT / "package.blood").read_text())[1]
revision = "unknown"
try:
    revision = subprocess.check_output(
        ["git", "rev-parse", "--short=12", "HEAD"], cwd=ROOT, stderr=subprocess.DEVNULL, text=True
    ).strip()
    if subprocess.call(["git", "diff", "--quiet", "HEAD", "--", "bbun", "sqlite", "package.blood",
                        "package.lock", "workspace.blood", "tools"], cwd=ROOT):
        revision += "-dirty"
except (FileNotFoundError, subprocess.CalledProcessError):
    pass  # Source archives have no Git checkout.

output = ROOT / "bbun/src/build_info.blood"
source = "namespace bbun\n"
for key, value in (("revision", revision), ("version", version), ("compiler", compiler)):
    source += f"\nfn build_{key}() -> str {{ {json.dumps(value)} }}\n"
if not output.exists() or output.read_text() != source:
    output.write_text(source)
