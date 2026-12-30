"""Check stable observables against a released bbun and pinned Bun separately."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
FIXTURE = ROOT / "tests/compat/contract-0.9.1.json"
CLI = BUILD / "bin" / ("bbun.exe" if os.name == "nt" else "bbun")
CASES = {
    "print": ["-p", "21*2"],
    "argv": ["args.ts", "abc", "xyz"],
    "exit": ["-e", "process.exit(7);console.log('unreachable')"],
    "exitCode": ["-e", "process.exitCode=7"],
    "syntax": ["-e", "const = ;"],
    "error kind": ["-e", "try{null.x}catch(e){console.log(e.name)}"],
    "URI error": ["-e", 'try{decodeURIComponent("%")}catch(e){console.log(e.name)}'],
    "async": ["-e", 'console.log(await Promise.resolve("done"))'],
    "json": ["-e", 'console.log(JSON.stringify({answer:42,valid:true}))'],
    "URL": ["-e", 'console.log(new URL("../b","https://example.org/a/").href)'],
    "pathname": ["-e", 'const u=new URL("https://shop.example/");u.pathname="/sale ";console.log(u.href)'],
    "body": ["-e", 'const r=new Response("test");console.log(await r.text(),r.bodyUsed)'],
    "sqlite": ["-e", 'const {Database}=require("bun:sqlite");const db=new Database(":memory:");console.log(db.query("select 42 as n").get().n);db.close()'],
    "module": ["main.mjs"],
    "test pass": ["test", "pass.test.js"],
    "test fail": ["test", "fail.test.js"],
}


def exercise(binary, bun=False):
    results = {}
    with tempfile.TemporaryDirectory(dir=BUILD) as tmp:
        root = Path(tmp)
        for file, text in {
            "args.ts": 'const args:string[]=process.argv.slice(2);console.log(args.join("/"))',
            "main.mjs": 'import {n} from "./dep.mjs";console.log(n)',
            "dep.mjs": 'export const n=42',
            "pass.test.js": 'import {test,expect} from "bun:test";test("ok",()=>expect(1).toBe(1))',
            "fail.test.js": 'import {test,expect} from "bun:test";test("bad",()=>expect(1).toBe(2))',
        }.items():
            (root / file).write_text(text)
        for name, args in CASES.items():
            result = subprocess.run([binary, *args], cwd=root, capture_output=True,
                                    text=True, timeout=10, encoding="utf-8")
            # Test reporter text, source paths and diagnostics vary across engines.
            results[name] = {"exit": result.returncode}
            if args[0] != "test" and name != "syntax":
                results[name]["stdout"] = result.stdout
        if not bun:
            # Read a pin from the 0.9.1 compatibility tree using the verified
            # archive already fetched by the clean-install job.
            (root / "package.json").write_text('{"dependencies":{"bytes":"3.1.2"}}')
            lock = root / "bbun.lock"
            original = json.dumps({"bytes": fixture["pin"]}).encode()
            lock.write_bytes(original)
            result = subprocess.run([binary, "install"], cwd=root, env=dict(
                os.environ, HOME=str(BUILD), LOCALAPPDATA=str(BUILD)), capture_output=True, timeout=30)
            results["lock"] = {"exit": result.returncode, "unchanged": lock.read_bytes() == original,
                               "installed": (root / "node_modules/bytes/package.json").exists()}
    return results


parser = argparse.ArgumentParser()
parser.add_argument("--previous", type=Path, help="verify the recorded release against a local 0.9.1")
args = parser.parse_args()
fixture = json.loads(FIXTURE.read_text())
baseline = fixture["results"]
if args.previous:
    previous = args.previous.resolve(strict=True)
    assert subprocess.check_output([previous, "--version"], text=True).strip() == "0.9.1"
    if exercise(previous) != baseline:
        raise SystemExit("0.9.1 executable disagrees with the checked-in baseline")
if subprocess.check_output(["bun", "--version"], text=True).strip() != "1.5.0":
    raise SystemExit("Expected Bun 1.5.0")
actual = exercise(CLI)
reference = exercise("bun", bun=True)
report = {"doctor": json.loads(subprocess.check_output([CLI, "doctor", "--json"])),
          "candidate": actual, "0.9.1": baseline, "bun-1.5.0": reference}
failed = []
fixes = {
    "exit": ({"exit": 7, "stdout": ""}, "Added process.exit, previously an unknown method"),
    "pathname": ({"exit": 0, "stdout": "https://shop.example/sale%20\n"},
                 "Preserved a trailing space when assigning URL.pathname"),
}
report["intentional_changes"] = []
for key in ("0.9.1", "bun-1.5.0"):
    changes = [name for name, expected in report[key].items() if expected != actual.get(name)]
    print(f"{key} matched {len(report[key])-len(changes)}/{len(report[key])} cases")
    # Each reviewed difference has to match both the pinned fix and Bun.
    if key == "0.9.1":
        for name, (expected, explanation) in fixes.items():
            if name in changes and actual[name] == reference[name] == expected:
                report["intentional_changes"].append(explanation)
                changes.remove(name)
    failed.extend((key, name) for name in changes)
report["differences"] = failed
dest = BUILD / "reports/contract.json"
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_text(json.dumps(report, indent=2) + "\n")
if failed:
    raise SystemExit(f"Contract differences: {failed}")
