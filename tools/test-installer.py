"""Exercise the published installer with this runner's archive and a bad checksum."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

target = sys.argv[1]
windows = os.name == "nt"
release = Path("build/release").resolve()
archive = "bbun-" + target + (".zip" if windows else ".tar.gz")
checksum = (release / (archive + ".sha256")).read_bytes()

# Substitute only the download transport. No external release or user install needed.
if windows:
    command = ["pwsh", "-NoProfile", "-NonInteractive", "-Command", """
$ErrorActionPreference = 'Stop'
function Invoke-WebRequest($Uri, $OutFile, [switch]$UseBasicParsing) {
    if ($Uri -notlike "https://github.com/notacatco/bloody-bun/releases/latest/download/*") { throw "Wrong release URL" }
    Copy-Item -LiteralPath (Join-Path $env:FIXTURES ([IO.Path]::GetFileName($Uri))) -Destination $OutFile
}
Get-Content -Raw site/public/install.ps1 | Invoke-Expression
"""]
else:
    command = ["bash", "-c", """
curl() {
  [[ "$7" == "https://github.com/notacatco/bloody-bun/releases/latest/download/${!#}" ]] || return 1
  cp "$FIXTURES/${!#}" "${!#}"
}
export -f curl
bash -s -- "$1" < site/public/install
""", "test-installer", target]

with tempfile.TemporaryDirectory() as tmp:
    dest = Path(tmp) / "bbun bin"
    binary = dest / ("bbun.exe" if windows else "bbun")
    shutil.copyfile(release / archive, Path(tmp) / archive)
    env = dict(os.environ, BBUN_BIN_DIR=str(dest), FIXTURES=tmp)
    manifest = Path(tmp) / "SHA256SUMS.txt"
    manifest.write_bytes(b"0"*64 + checksum[64:])
    if subprocess.run(command, env=env).returncode == 0 or binary.exists():
        sys.exit("Installer accepted an invalid checksum")
    manifest.write_bytes(checksum)
    subprocess.run(command, env=env, check=True)
    if subprocess.check_output([binary, "-p", "6 * 7"], text=True).strip() != "42":
        sys.exit("Installed binary failed smoke test")
