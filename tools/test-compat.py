"""Exercise pinned packages in separate processes and compare output with Bun."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parents[1] / "tests" / "compat"
BBUN = Path(os.getenv("BBUN", "build/bin/bbun.exe" if os.name == "nt" else "build/bin/bbun")).resolve()
BUILD = HERE.parents[1] / "build"
APPS = {
    "Hono API": ["smoke.cjs"],
    "SQLite": ["database.mjs"],
    "CLI": ["cli.cjs", "--input", "package.json", "--limit", "4"],
    "stream": ["stream.mjs"],
    "TypeScript": ["invoice.ts"],
    "Link editor": ["links.mjs"],
    "CSV inventory": ["import.cjs"],
    "Config merge": ["config.cjs"],
    "Checkout": ["checkout.cjs"],
    "Renewal reminders": ["renewal.cjs"],
    "Contact cleanup": ["contacts.cjs"],
    "Legacy redirects": ["redirect.cjs"],
    "HTML report": ["report.cjs"],
    "Event deduplication": ["dedupe.cjs"],
    "Session cookie": ["session.cjs"],
}
# Only bbun runtime differences are exploratory. Both installs must run under Bun.
EXPLORATORY = {"he", "jose", "require-from-string", "resolve-from"}


def run(engine, args, folder):
    try:
        p = subprocess.run([engine, *args], cwd=folder, capture_output=True, timeout=20,
                           encoding="utf-8")
    except subprocess.TimeoutExpired:
        raise ValueError("timeout") from None
    if p.returncode or not p.stdout.strip():
        raise ValueError(f"exit {p.returncode} {p.stderr.strip()[-240:]}")
    return p.stdout.strip()


def check(trees, matrix):
    pins = json.loads((HERE / "package.json").read_text())["dependencies"]
    probes = json.loads((HERE / "probes.json").read_text(encoding="utf-8"))
    if probes.keys() != pins.keys() or not EXPLORATORY <= probes.keys():
        raise SystemExit("Probe list and manifest disagree")
    for folder in trees.values():
        for name, version in pins.items():
            installed = folder / "node_modules" / name / "package.json"
            if json.loads(installed.read_text(encoding="utf-8"))["version"] != version:
                raise SystemExit(f"Expected {name}@{version} in {folder}")

    columns = [(f"{label} install / {runtime}", engine, folder)
               for label, folder in trees.items()
               for runtime, engine in (("bun", "bun"), ("bbun", BBUN))]
    headers = ["Case", "Suite"] + [label for label, _, _ in columns]
    rows = [" | ".join(headers), " | ".join(["---"] * len(headers))]
    failed = set()
    exploratory = set()
    packages = {name: ["-e", f'const m=require("{name}");console.log(JSON.stringify({expr}))']
                for name, expr in probes.items()}
    for group, cases in [("packages", packages), ("apps", APPS)]:
        passed = 0
        for name, args in cases.items():
            trial = group == "packages" and name in EXPLORATORY
            row = [f"{name}@{pins[name]}" if group == "packages" else name,
                   "exploratory" if trial else "required"]
            expected = None
            for index, (label, engine, folder) in enumerate(columns):
                try:
                    actual = run(engine, args, folder)
                    if index == 0:
                        expected = actual
                    elif expected is None or actual != expected:
                        raise ValueError(f"{actual[:80]} expected {str(expected)[:80]}")
                    row.append("pass")
                except ValueError as error:
                    print(name, label, error, flush=True)
                    row.append("fail")
                    if engine == "bun" or not trial:
                        failed.add(name)
                    else:
                        exploratory.add(name)
            rows.append(" | ".join(row))
            passed += "fail" not in row
        print(f"{passed}/{len(cases)} {group} passed", flush=True)
    matrix.parent.mkdir(parents=True, exist_ok=True)
    matrix.write_text("\n".join(rows) + "\n", encoding="utf-8")
    print("Exploratory failures", sorted(exploratory))
    if failed:
        raise SystemExit(f"Required failures {sorted(failed)}")


def install(target, engine):
    target.mkdir()
    for name in ["package.json", engine + ".lock", *(args[0] for args in APPS.values())]:
        shutil.copyfile(HERE / name, target / name)
    cmd = (["bun", "install", "--frozen-lockfile", "--ignore-scripts"]
           if engine == "bun" else [BBUN, "install"])
    env = dict(os.environ, HOME=str(BUILD), LOCALAPPDATA=str(BUILD),
               BUN_INSTALL_CACHE_DIR=str(BUILD / "cache"))
    subprocess.run(cmd, cwd=target, timeout=240, check=True, env=env)
    for name in ("package.json", engine + ".lock"):
        if (target / name).read_bytes() != (HERE / name).read_bytes():
            raise SystemExit(f"{engine} install changed {name}")
    return target


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--install", action="store_true", help="compare two clean locked installs")
    parser.add_argument("--matrix", type=Path, default=BUILD / "reports" / "compat.md")
    args = parser.parse_args()
    if args.install:
        BUILD.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=BUILD) as scratch:
            check({name: install(Path(scratch) / name, name) for name in ("bun", "bbun")}, args.matrix)
    else:
        check({"bun": HERE}, args.matrix)
