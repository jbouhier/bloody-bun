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
CASES = {
    "bytes": 'm("2kb")',
    "cookie": 'm.parse("a=one%20two; b=2").a',
    "cross-env": 'm(["MODE=test"])',
    "debug": 'm("bbun").namespace',
    "dotenv": 'm.parse("PORT=3000").PORT',
    "escape-string-regexp": 'm("a.b")',
    "fast-deep-equal": 'm([{a:2}],[{a:2}])',
    "hono": 'typeof new m.Hono().request',
    "inherits": '(()=>{function A(){} function B(){} m(B,A);return new B() instanceof A})()',
    "is-number": 'm("0.5")',
    "kleur": 'm.red("ok")',
    "lodash": 'm.chunk([1,2,3],2)',
    "mime-types": 'm.lookup("app.json")',
    "minimist": 'm(["--port","123"]).port',
    "ms": 'm("2h")',
    "nanoid": 'm.nanoid(12).length',
    "once": '(()=>{const f=m(x=>x);return [f(1),f(2)]})()',
    "picocolors": 'm.createColors(false).green("ok")',
    "picomatch": 'm("**/*.js")("src/app.js")',
    "qs": 'm.parse("a[b]=x").a.b',
    "semver": 'm.satisfies("1.2.3","^1.0.0")',
    "uuid": 'm.validate(m.v4())',
    "wrappy": 'm(cb=>cb)(()=>42)()',
    "yaml": 'm.parse("a: [1,2]").a',
    "zod": 'm.z.number().parse(42)',
}


def run(engine, args, folder):
    p = subprocess.run([engine, *args], cwd=folder, capture_output=True, timeout=20, text=True)
    if p.returncode or not p.stdout.strip():
        raise ValueError(f"exit {p.returncode} {p.stderr.strip()[:180]}")
    return p.stdout.strip()


def check(folder, cases):
    failed = []
    for name, args in cases.items():
        expected = run("bun", args, folder)
        try:
            actual = run(BBUN, args, folder)
            if actual != expected:
                raise ValueError(f"{actual[:80]} expected {expected[:80]}")
        except (ValueError, subprocess.TimeoutExpired) as e:
            print(name, e, flush=True)
            failed.append(name)
    print(f"{len(cases)-len(failed)}/{len(cases)} passed. Failures: {failed}", flush=True)
    return failed


def verify(folder):
    assert CASES.keys() == json.loads((HERE / "package.json").read_text())["dependencies"].keys()
    failed = check(folder, {name: ["-e", f'const m=require("{name}");console.log(JSON.stringify({expr}))']
                    for name, expr in CASES.items()})
    apps = check(folder, {
        "Hono API": ["smoke.cjs"],
        "SQLite": ["database.mjs"],
        "CLI": ["cli.cjs", "--input", "package.json", "--limit", "4"],
        "stream": ["stream.mjs"],
        "TypeScript": ["invoice.ts"],
    })
    if apps or failed:
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--install", action="store_true", help="install from bbun.lock in a clean directory")
    if parser.parse_args().install:
        with tempfile.TemporaryDirectory() as scratch:
            target = Path(scratch)
            for file in HERE.iterdir():
                if file.name in ("package.json", "bbun.lock") or file.suffix in (".ts", ".cjs", ".mjs"):
                    shutil.copyfile(file, target / file.name)
            subprocess.run([BBUN, "install"], cwd=target, timeout=240, check=True)
            if (target / "bbun.lock").read_bytes() != (HERE / "bbun.lock").read_bytes():
                raise SystemExit("Install unexpectedly changed locked packages")
            verify(target)
    else:
        verify(HERE)
