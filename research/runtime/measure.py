"""Paired process timings for the existing app fixtures and module probes."""
import argparse
import csv
import json
import platform
from pathlib import Path
import runpy
import shutil
import statistics
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "tests/compat"
APPS = runpy.run_path(str(ROOT / "tools/test-compat.py"))["APPS"]


def cases(folder):
    yield "Startup", ["-e", "console.log(42)"]
    yield from APPS.items()
    for package in ("hono", "zod", "semver", "validator"):
        yield f"Load {package}", ["-e", f'const m=require("{package}"); console.log(typeof m)']
    # Three ways to load the very same module. Require identity on every call.
    pkg = folder / "node_modules/bbun-lookup-fixture"
    pkg.mkdir()
    (pkg / "package.json").write_text('{"name":"bbun-lookup-fixture","main":"index.js"}')
    (pkg / "index.js").write_text("module.exports = {value: 42}\n")
    for mode, spec in [
        ("exact", "./node_modules/bbun-lookup-fixture/index.js"),
        ("extensionless", "./node_modules/bbun-lookup-fixture/index"),
        ("package", "bbun-lookup-fixture"),
    ]:
        code = f"""const first = require("{spec}")
for (let i = 0; i < 1000; i++) {{
    if (require("{spec}") !== first) throw Error("identity changed")
}}
console.log(first.value)"""
        yield f"Repeat {mode}", ["-e", code]


def run(engine, args, folder):
    start = time.perf_counter_ns()
    result = subprocess.run([engine, *args], cwd=folder, capture_output=True, timeout=30)
    elapsed = time.perf_counter_ns() - start
    if result.returncode:
        raise RuntimeError(f"{engine} {args} failed: {result.stderr.decode(errors='replace')}")
    return elapsed, result.stdout, result.stderr


def measure(folder, engines, labels, pairs, writer, changed):
    for index, (name, args) in enumerate(cases(folder)):
        if name in changed:
            old, new, expected = [run(exe, args, folder)[1] for exe in (*engines, "bun")]
            if not expected or new != expected or old == new:
                raise ValueError(f"{name} is not a confirmed output fix")
            print(f"{name}: corrected output verified against Bun, no speed comparison", file=sys.stderr)
            continue
        samples = [[], []]
        baseline = None
        for i in range(-5, pairs):
            first = (index + i) % 2
            times = [0, 0]
            for which in (first, 1 - first):
                times[which], output, _ = run(engines[which], args, folder)
                if baseline is None:
                    baseline = output
                if output != baseline or not output:
                    raise ValueError(f"{name} stdout mismatch: {output!r}, expected {baseline!r}")
            if i >= 0:
                writer.writerow([name, i + 1, labels[first], *times])
                for series, value in zip(samples, times):
                    series.append(value / 1e6)
        base, candidate = map(statistics.median, samples)
        print(f"{name:25} {base:8.2f} {candidate:8.2f} ms  {candidate/base:.2f}x", file=sys.stderr)


def profile(folder, engines, pairs, writer):
    fields = ["run_ns", "resolutions", "resolved_bytes", "parses", "parsed_bytes",
              "resolve_ns", "lex_ns", "parse_ns", "register_ns"]
    writer.writerow(["case", "trial", *fields])
    for name, args in cases(folder):
        _, expected, _ = run(engines[0], args, folder)
        for i in range(-5, pairs):
            _, output, raw = run(engines[1], args, folder)
            values = [int(x) for x in raw.strip().split(b",")]
            if len(values) != len(fields) or output != expected or not output:
                raise ValueError(f"Check {name} output and loader.patch instrumentation")
            if i >= 0:
                writer.writerow([name, i + 1, *values])


def compare_bundles(folder, engines, writer):
    writer.writerow(["case", "bun_source", "bbun_source", "bun_build_on_bun",
                     "bun_build_on_bbun", "bbun_build_on_bun", "bbun_build_on_bbun"])

    def compare(script, expected):
        for engine in engines:
            p = subprocess.run([engine, *script], cwd=folder, capture_output=True, timeout=30)
            if p.returncode:
                yield f"exit {p.returncode}"
            else:
                yield "pass" if p.stdout == expected else "different output"

    for name, args in APPS.items():
        _, expected, _ = run(engines[0], args, folder)
        if not expected:
            raise ValueError(f"Missing Bun reference for {name}")
        row = [name, *compare(args, expected)]
        for index, compiler in enumerate(engines):
            output = f"bundle-{index}.js"
            cmd = [compiler, "build", args[0], "--outfile", output]
            if index == 0:
                cmd.append("--target=bun")
            build = subprocess.run(cmd, cwd=folder, capture_output=True, timeout=30)
            if build.returncode:
                print(name, build.stderr.decode(errors="replace")[:180], file=sys.stderr)
                row.extend(["build failed"] * 2)
            else:
                row.extend(compare([output, *args[1:]], expected))
                (folder / output).unlink()
        writer.writerow(row)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("bbun", type=Path)
    parser.add_argument("--pairs", type=int, default=30)
    parser.add_argument("--changed-app", action="append", choices=list(APPS), default=[],
                        help="verify a known output fix against Bun before omitting its timings")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--profile", action="store_true", help="use a build with loader.patch")
    modes.add_argument("--baseline", type=Path, help="compare a candidate to the supplied bbun build")
    modes.add_argument("--bundles", action="store_true", help="compare source and bundled outputs")
    options = parser.parse_args()
    if options.changed_app and not options.baseline:
        parser.error("--changed-app requires --baseline")
    if options.pairs < 1:
        parser.error("expected a positive pair count")
    bun = shutil.which("bun")
    if not bun:
        parser.error("bun missing from PATH")
    reference = options.baseline.resolve(strict=True) if options.baseline else bun
    engines = [reference, options.bbun.resolve(strict=True)]
    labels = ("base", "candidate") if options.baseline else ("bun", "bbun")
    print(platform.platform(), file=sys.stderr)
    for engine in engines:
        version = subprocess.check_output([engine, "--version"], text=True).strip()
        print(engine, version, file=sys.stderr)
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for name in ("package.json", "bun.lock", *(args[0] for args in APPS.values())):
            shutil.copyfile(FIXTURES / name, folder / name)
        subprocess.run([bun, "install", "--frozen-lockfile", "--ignore-scripts"],
                       cwd=folder, check=True, stdout=subprocess.DEVNULL)
        pins = json.loads((folder / "package.json").read_text())["dependencies"]
        for name, version in pins.items():
            path = folder / "node_modules" / name / "package.json"
            if json.loads(path.read_text(encoding="utf-8"))["version"] != version:
                raise ValueError(f"Expected {name}@{version}")
        writer = csv.writer(sys.stdout, lineterminator="\n")
        if options.bundles:
            compare_bundles(folder, engines, writer)
            return
        if options.profile:
            profile(folder, engines, options.pairs, writer)
            return
        writer.writerow(["case", "pair", "first", *(label + "_ns" for label in labels)])
        measure(folder, engines, labels, options.pairs, writer, options.changed_app)


if __name__ == "__main__":
    main()
