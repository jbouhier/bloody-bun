"""Package a native bbun build, then run the extracted executable."""
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile

target = sys.argv[1]
windows = os.name == "nt"
exe = "bbun.exe" if windows else "bbun"
archive = Path("build/release") / ("bbun-" + target + (".zip" if windows else ".tar.gz"))
archive.parent.mkdir(parents=True, exist_ok=True)
compiler = Path(shutil.which("blood")).resolve().parent
# The Windows distribution puts blood.exe in bin/ below the notices.
if windows and compiler.name.lower() == "bin":
    compiler = compiler.parent

files = {
    exe: Path("build/bin") / exe,
    "BLOOD-LICENSE": compiler / "LICENSE",
    "THIRD-PARTY-NOTICES.md": compiler / "THIRD-PARTY-NOTICES.md",
    "UNICODE-LICENSE.txt": compiler / "UNICODE-LICENSE.txt",
    "LICENSE": Path("LICENSE"),
    "NOTICE.md": Path("NOTICE.md"),
    "CONTRIBUTING.md": Path("CONTRIBUTING.md"),
    "SECURITY.md": Path("SECURITY.md"),
    "README.md": Path("README.md"),
    # The Unix executable occupies the archive's top-level bbun path.
    "docs/portable-engine.md": Path("bbun/README.md"),
}
# Copy the notices from the exact native archive verified by Blood.
pkg = Path(json.loads(subprocess.check_output(
    ["blood", "--json", "pkg", "info", "crypto.awslc"]
))["cache_path"])
native_target = target.replace("x86_64", "x64")
manifest = (pkg / "package.blood").read_text(encoding="utf-8")
digest = re.search(r'target: "' + re.escape(native_target) + r'"\s+url: "[^"]+"\s+sha256: "([a-f0-9]{64})"', manifest)[1]
licenses = pkg.parent / "native" / digest / "licenses"
for name in ("LICENSE.argon2", "LICENSE.aws-lc", "NOTICE.aws-lc"):
    files[name] = licenses / name

for notes in sorted(Path(".").glob("RELEASE-*.md")):
    files[notes.name] = notes

for directory in ("docs", "bench/fixtures", "skills/bbun"):
    for path in sorted(Path(directory).rglob("*")):
        if path.is_file():
            files[path.as_posix()] = path

with tempfile.TemporaryDirectory() as tmp:
    for name, path in files.items():
        if path.parent == Path("docs") and path.suffix == ".md":
            data = path.read_bytes()
            if b"../bbun/README.md" in data:
                copy = Path(tmp) / path.name
                copy.write_bytes(data.replace(b"../bbun/README.md", b"portable-engine.md"))
                files[name] = copy
    metadata = Path(tmp) / "build.json"
    doctor = json.loads(subprocess.check_output([files[exe], "doctor", "--json"]))
    metadata.write_text(json.dumps(dict(doctor, native_sha256=digest), indent=2) + "\n", encoding="utf-8")
    files["build.json"] = metadata
    if windows:
        with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as out:
            for name, path in files.items():
                out.write(path, name)
    else:
        with tarfile.open(archive, "w:gz") as out:
            for name, path in files.items():
                out.add(path, name)
    shutil.unpack_archive(archive, tmp)
    binary = Path(tmp) / exe

    def run(*args):
        return subprocess.check_output([binary, *args], cwd=tmp, text=True).strip()

    version = run("--version")
    if json.loads(run("doctor", "--json")) != doctor:
        sys.exit("Extracted executable has different build metadata")
    if not version or f'version: "{version}"' not in Path("package.blood").read_text():
        sys.exit(f"Unexpected bbun version {version!r}")
    if not (Path(tmp) / f"RELEASE-{version}.md").is_file():
        sys.exit(f"Missing release notes for {version}")
    if os.getenv("GITHUB_REF_TYPE") == "tag":
        if not re.fullmatch(r"[0-9]+[.][0-9]+[.][0-9]+", version):
            sys.exit("Only stable versions can be published")
        if "v" + version != os.environ["GITHUB_REF_NAME"]:
            sys.exit("Release tag does not match bbun version")
    if run("-p", "6 * 7") != "42":
        sys.exit("Packaged CLI failed arithmetic smoke test")
    Path(tmp, "smoke.ts").write_text("const n: number = 21; console.log(n * 2)")
    if run("smoke.ts") != "42":
        sys.exit("Packaged CLI failed TypeScript smoke test")
    print(f"Verified {archive.name} with bbun {version}")

digest = hashlib.sha256(archive.read_bytes()).hexdigest()
archive.with_name(archive.name + ".sha256").write_bytes(f"{digest}  {archive.name}\n".encode())
