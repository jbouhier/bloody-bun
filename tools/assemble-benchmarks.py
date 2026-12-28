"""Stage this run's three native artifacts for the static site."""
import json
from pathlib import Path
import shutil

targets = {
    "macos-arm64": ("Darwin", "arm64", ""),
    "linux-x86_64": ("Linux", "x86_64", "linux"),
    "windows-x86_64": ("Windows", "amd64", "windows"),
}
expected = {s["file"] for s in json.loads(Path("site/src/benchmark-data.json").read_bytes())}
for target, (system, arch, folder) in targets.items():
    source = Path("build/reports") / ("measurements-" + target)
    dest = Path("site/public") / folder
    dest.mkdir(exist_ok=True)
    summary = source / "benchmark-data.json"
    suites = json.loads(summary.read_bytes())
    if {s["file"] for s in suites} != expected:
        raise SystemExit(f"Incomplete benchmark artifact for {target}")
    for name in expected:
        path = source / (name + ".json")
        data = json.loads(path.read_bytes())
        if data["os"].split()[0] != system or data["arch"] != arch:
            raise SystemExit(f"Incorrect platform in {path}")
        shutil.copyfile(path, dest / path.name)
    shutil.copyfile(summary, (dest if folder else Path("site/src")) / summary.name)
