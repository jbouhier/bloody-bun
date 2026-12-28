"""Run the Blood harness on the host and stage only fresh reports for Pages."""
import json
import os
import platform
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path


def cpu_name():
    if platform.system() == "Windows":
        import winreg
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as key:
            return winreg.QueryValueEx(key, "ProcessorNameString")[0].strip()
    if platform.system() == "Darwin":
        return subprocess.check_output(["sysctl", "-n", "machdep.cpu.brand_string"], text=True).strip()
    return next(line.split(":", 1)[1].strip() for line in Path("/proc/cpuinfo").read_text().splitlines()
                if line.startswith("model name"))


runner = Path("build/bin") / ("bench.exe" if os.name == "nt" else "bench")
subprocess.run(["blood", "test"], cwd="bench", check=True)
subprocess.run(["blood", "build", "-o", "../" + runner.as_posix()], cwd="bench", check=True)
started = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
env = dict(os.environ, BENCH_CPU=cpu_name(), BENCH_OS=platform.system() + " " + platform.release(),
           BENCH_ARCH=platform.machine().lower(), BENCH_DATE=started, COPYFILE_DISABLE="1")
for mode in ("all", "--check"):
    subprocess.run([runner, mode], env=env, check=True)

dest = Path("build/measurements")
dest.mkdir(exist_ok=True)
summary = Path("site/src/benchmark-data.json")
suites = json.loads(summary.read_bytes())
if len({suite["file"] for suite in suites}) != 12:
    raise SystemExit("Expected twelve benchmark reports")
for suite in suites:
    report = Path("site/public") / (suite["file"] + ".json")
    if json.loads(report.read_bytes())["date"] != started:
        raise SystemExit(f"Stale report: {report}")
    shutil.copyfile(report, dest / report.name)
shutil.copyfile(summary, dest / summary.name)
