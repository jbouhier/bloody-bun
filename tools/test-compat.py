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
    "Route matcher": ["routes.cjs"],
    "Release selection": ["release.cjs"],
    "Config audit": ["audit.cjs"],
    "JSON patch": ["patch.cjs"],
    "Asset manifest": ["assets.cjs"],
    "Unique slugs": ["tags.cjs"],
    "HTTP byte ranges": ["ranges.cjs"],
    "Query filtering": ["filter.cjs"],
    "Bin inventory": ["inventory.cjs"],
    "Sales tax": ["receipt.cjs"],
    "Header negotiation": ["headers.cjs"],
    "Spelling suggestions": ["aliases.cjs"],
    "Text export": ["export.cjs"],
    "Cache keys": ["cache.cjs"],
    "CLI flags": ["config-cli.cjs", "serve", "--port", "8080", "--verbose"],
    "Session cookie": ["session.cjs"],
}


def run(engine, args, folder):
    try:
        p = subprocess.run([engine, *args], cwd=folder, capture_output=True, timeout=20,
                           encoding="utf-8")
    except subprocess.TimeoutExpired:
        raise ValueError("timeout") from None
    if p.returncode or not p.stdout.strip():
        raise ValueError(f"exit {p.returncode} {p.stderr.strip()[-240:]}")
    return p.stdout


def check_bundles(trees, rows, failed):
    # Use Bun source output as the oracle, even for the bbun install.
    with tempfile.TemporaryDirectory(dir=BUILD) as scratch:
        passed = 0
        for name, args in APPS.items():
            try:
                expected = run("bun", args, next(iter(trees.values())))
            except ValueError:
                failed.add(name)
                continue
            matches = True
            for label, folder in trees.items():
                for bundler, engine in (("bun", "bun"), ("bbun", BBUN)):
                    dest = Path(scratch) / f"{bundler}.js"
                    dest.unlink(missing_ok=True)
                    command = [engine, "build", args[0], "--outfile", dest]
                    if bundler == "bun":
                        command.append("--target=bun")
                    row = [name, label, bundler]
                    try:
                        subprocess.run(command, cwd=folder, check=True, capture_output=True, timeout=45)
                    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                        print(name, label, bundler, (error.stderr or b"")[-400:], flush=True)
                        row.extend(["fail", "fail"])
                    else:
                        for runtime in ("bun", BBUN):
                            try:
                                result = run(runtime, [dest, *args[1:]], folder)
                                if result != expected:
                                    raise ValueError(f"{result[:80]} expected {expected[:80]}")
                                row.append("pass")
                            except ValueError as error:
                                print(name, label, bundler, runtime, error, flush=True)
                                row.append("fail")
                    rows.append(" | ".join(row))
                    if "fail" in row:
                        failed.add(name)
                        matches = False
            passed += matches
        return passed


def check(trees, matrix):
    pins = json.loads((HERE / "package.json").read_text())["dependencies"]
    probes = json.loads((HERE / "probes.json").read_text(encoding="utf-8"))
    if probes.keys() != pins.keys() or len(probes) != 207 or len(APPS) != 30:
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
    packages = {name: ["-e", f'const m=require("{name}");console.log(JSON.stringify({expr}))']
                for name, expr in probes.items()}
    for group, cases in [("packages", packages), ("apps", APPS)]:
        passed = 0
        for name, args in cases.items():
            row = [f"{name}@{pins[name]}" if group == "packages" else name,
                   "required"]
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
                    failed.add(name)
            rows.append(" | ".join(row))
            passed += "fail" not in row
        print(f"{passed}/{len(cases)} {group} passed", flush=True)
    rows.extend(["", "Case | Install | Bundler | Bun | bbun", "--- | --- | --- | --- | ---"])
    BUILD.mkdir(exist_ok=True)
    count = check_bundles(trees, rows, failed)
    summary = f"{count}/{len(APPS)} bundles matched source on both engines with both bundlers"
    print(summary, flush=True)
    rows.extend(["", summary])
    matrix.parent.mkdir(parents=True, exist_ok=True)
    matrix.write_text("\n".join(rows) + "\n", encoding="utf-8")
    if failed:
        raise SystemExit(f"Required failures {sorted(failed)}")


def install(target, engine):
    target.mkdir()
    for name in ["package.json", engine + ".lock", *(args[0] for args in APPS.values())]:
        shutil.copyfile(HERE / name, target / name)
    cmd = (["bun", "install", "--frozen-lockfile", "--ignore-scripts"]
           if engine == "bun" else [BBUN, "ci"])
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
