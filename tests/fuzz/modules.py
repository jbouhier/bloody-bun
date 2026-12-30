"""Compare Bun and bbun on generated module graphs and timer behavior."""
import argparse
import csv
import itertools
import json
from pathlib import Path
import subprocess
import sys
import tempfile

EXTENSIONS = (".js", ".mjs", ".cjs", ".ts", ".mts", ".cts", ".jsx", ".tsx", ".json")
PAIRS = list(itertools.combinations(EXTENSIONS, 2))


def invoke(binary, *args, folder):
    return subprocess.run([binary, *args], cwd=folder, text=True, timeout=15,
                          encoding="utf-8", capture_output=True)


def successful(binary, *args, folder):
    result = invoke(binary, *args, folder=folder)
    if result.returncode:
        raise RuntimeError(f"{binary} {args} failed: {result.stderr}")
    return result.stdout.strip().splitlines()


def bundle(binary, entry, folder):
    args = ["build", entry, "--outfile", "bundle.js"]
    if binary == "bun":
        args.append("--target=bun")
    successful(binary, *args, folder=folder)
    return successful(binary, "bundle.js", folder=folder)


def collisions(binary, mode, folder, location):
    root = Path(".") if location == "local" else Path("node_modules/fixture")
    (folder / root).mkdir(parents=True, exist_ok=True)
    entry = (root / ("main.cjs" if mode == "require" else "main.mjs")).as_posix()
    lines = []
    for i, pair in enumerate(PAIRS):
        for ext in pair:
            if ext == ".json":
                prefix = ""
            elif mode == "require" or ext in (".cjs", ".cts"):
                prefix = "module.exports = "
            else:
                prefix = "export default "
            (folder / root / f"p{i}{ext}").write_text(prefix + json.dumps(ext))
        if mode == "require":
            lines.append(f'console.log(require("./p{i}"))')
        else:
            lines.extend([f'import v{i} from "./p{i}"', f'console.log(v{i})'])
    (folder / entry).write_text("\n".join(lines) + "\n")
    result = successful(binary, entry, folder=folder)
    built = bundle(binary, entry, folder)
    if len(result) != len(PAIRS) or len(built) != len(PAIRS):
        raise ValueError(f"{binary} {entry} returned {len(result)} lines")
    for (a, b), winner, emitted in zip(PAIRS, result, built):
        if winner not in (a, b):
            raise ValueError((a, b, winner))
        yield f"{location} {mode} {a} {b}", winner
        yield f"{location} built {mode} {a} {b}", emitted


def conditions(binary, folder):
    # Check all orderings independently of the extension collision fixtures.
    targets = ("bun", "default", "import", "require")
    for mode in ("import", "require"):
        source = []
        for i, order in enumerate(itertools.permutations(targets)):
            pkg = f"p{i}"
            root = folder / "node_modules" / pkg
            root.mkdir(exist_ok=True)
            exports = {key: f"./{key}.cjs" for key in order}
            (root / "package.json").write_text(json.dumps({"exports": exports}))
            for key, path in exports.items():
                (root / path).write_text(f'module.exports="{key}"')
            if mode == "import":
                source.append(f'import value{i} from "{pkg}";console.log(value{i});')
            else:
                source.append(f'console.log(require("{pkg}"));')
        entry = "order.mjs" if mode == "import" else "order.cjs"
        (folder / entry).write_text("\n".join(source))
        for kind, outputs in (("source", successful(binary, entry, folder=folder)),
                              ("bundle", bundle(binary, entry, folder))):
            for order, actual in zip(itertools.permutations(targets), outputs, strict=True):
                yield f"{mode} {kind} {' '.join(order)}", actual


def probe(binary, extended=False):
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for location in ("local", "dependency"):
            for mode in ("require", "import"):
                yield from collisions(binary, mode, folder, location)
        if extended:
            yield from conditions(binary, folder)
        (folder / "answer.cjs").write_text('module.exports = 42\n')
        (folder / "main.mjs").write_text('import answer from "./answer.cjs"\nconsole.log(answer)\n')
        yield "exact CJS default", " ".join(successful(binary, "main.mjs", folder=folder))
        yield "bundled CJS default", " ".join(bundle(binary, "main.mjs", folder))
        yield "same bundle on Bun", " ".join(successful("bun", "bundle.js", folder=folder))
        (folder / "bundle.js").unlink()
        (folder / "pick.json").write_text('"first"')
        (folder / "replace.cjs").write_text("""
const read = () => require("./pick")
console.log(read())
require("node:fs").writeFileSync("./pick.js", 'module.exports="second"')
console.log(read())
""")
        yield "new sibling, same process", " ".join(successful(binary, "replace.cjs", folder=folder))
        yield "new sibling, fresh process", " ".join(successful(
            binary, "-e", 'console.log(require("./pick"))', folder=folder))
        tests = {
            "deadline": """import {test, expect} from "bun:test"
test("deadline", async () => {
  await Bun.sleep(50)
  expect(1).toBe(1)
}, 5)
""",
            "fake timers": """import {test, expect, jest} from "bun:test"
test("advance", () => {
  jest.useFakeTimers()
  let calls = 0
  setTimeout(() => calls++, 10)
  jest.advanceTimersByTime(9)
  expect(calls).toBe(0)
  jest.advanceTimersByTime(1)
  expect(calls).toBe(1)
  jest.useRealTimers()
})
""",
        }
        for name, source in tests.items():
            (folder / "probe.test.ts").write_text(source)
            p = invoke(binary, "test", "probe.test.ts", folder=folder)
            diagnostic = p.stdout + p.stderr
            if "timed out" in diagnostic:
                outcome = "timeout"
            elif "Missing export jest" in diagnostic:
                outcome = "missing jest"
            elif p.returncode == 0:
                outcome = "pass"
            else:
                raise RuntimeError(diagnostic)
            yield name, f"{outcome} (exit {p.returncode})"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("bbun", type=Path)
    parser.add_argument("--check", action="store_true", help="include export conditions and fail on drift")
    opt = parser.parse_args()
    reference = dict(probe("bun", opt.check))
    measured = dict(probe(opt.bbun.resolve(strict=True), opt.check))
    if reference.keys() != measured.keys():
        raise ValueError("Case names differ")
    if opt.check:
        failed = [name for name in reference if reference[name] != measured[name]]
        for name in failed:
            print(f"{name}: Bun {reference[name]!r}, bbun {measured[name]!r}")
        print(f"{len(reference) - len(failed)}/{len(reference)} module and timer probes matched")
        if failed:
            raise SystemExit(1)
        return
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["case", "bun", "bbun"])
    for name, expected in reference.items():
        writer.writerow([name, expected, measured[name]])
    for location in ("local", "dependency"):
        for mode in ("require", "import", "built require", "built import"):
            prefix = f"{location} {mode} "
            count = sum(expected != measured[name] for name, expected in reference.items()
                        if name.startswith(prefix))
            print(f"{prefix}{count}/{len(PAIRS)} differences", file=sys.stderr)


if __name__ == "__main__":
    main()
