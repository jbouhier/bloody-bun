"""Mixed-origin fetch, timeout recovery and resource use in one long-lived client."""
import argparse
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
import time

memory = runpy.run_path(str(Path(__file__).with_name("test-runtime-memory.py")))
server, sample, BBUN = (memory[k] for k in ("server", "sample", "BBUN"))


def handles(pid):
    if os.name == "nt":
        return int(subprocess.check_output(["powershell", "-NoProfile", "-Command",
                                            f"(Get-Process -Id {pid}).HandleCount"]))
    path = Path(f"/proc/{pid}/fd")
    if path.is_dir():
        return len(list(path.iterdir()))
    lines = subprocess.check_output(["lsof", "-nP", "-a", "-p", str(pid), "-Ff"])
    return sum(x.startswith(b"f") and x[1:].isdigit() for x in lines.splitlines())


ORIGIN = """
    const server=Bun.serve({port:0,async fetch(req,s){
        if(req.url.endsWith("/stop")) s.stop();
        if(req.url.endsWith("/slow")) await Bun.sleep(60);
        return new Response("ok");
    }});
    console.log(server.port);
"""
CLIENT = """
    const fs=require("fs"), base=@BASE, fast=@FAST, slow=@SLOW;
    for(let n=1;n<=@COUNT;n++){
        const jobs=[];
        for(let k=0;k<100;k++){
            if(k<10) jobs.push(fetch(slow+"slow",{signal:AbortSignal.timeout(5)})
                .then(()=>{throw Error("timeout missed")},e=>e.name));
            else jobs.push(fetch(fast+"ok").then(r=>r.text()));
        }
        const values=await Promise.all(jobs);
        if(values.join("")!=="TimeoutError".repeat(10)+"ok".repeat(90))throw Error("bad outcome");
        if(n===@WARM || n===@HALF || n===@COUNT){
            await Bun.sleep(100);
            if(await (await fetch(slow+"ok")).text()!=="ok")throw Error("recovery");
            fs.writeFileSync(base+n,"ready");
            while(!fs.existsSync(base+n+".go")) Bun.sleepSync(5);
        }
    }
    for(const url of [fast,slow]) await (await fetch(url+"stop")).text();
"""


def run(count):
    checkpoints = (count // 5, count // 2, count)
    with tempfile.TemporaryDirectory() as folder, server(ORIGIN) as fast, server(ORIGIN) as slow:
        base = os.path.join(folder, "ready")
        source = CLIENT.replace("@BASE", json.dumps(base))
        for key, port in [("@FAST", fast), ("@SLOW", slow)]:
            source = source.replace(key, f'"http://127.0.0.1:{port}/"')
        for key, step in zip(("@WARM", "@HALF", "@COUNT"), checkpoints):
            source = source.replace(key, str(step))
        readings, sizes = [], []
        with subprocess.Popen([BBUN, "-e", source]) as child:
            try:
                for step in checkpoints:
                    path = base + str(step)
                    deadline = time.monotonic() + max(90, count * 0.2)
                    while not Path(path).exists():
                        if child.poll() is not None or time.monotonic() > deadline:
                            raise AssertionError(f"client failed before batch {step}")
                        time.sleep(.02)
                    sample("mixed fetch", child.pid, step * 100, readings)
                    sizes.append(handles(child.pid))
                    print(f"{step * 10} timeouts, {sizes[-1]} descriptors/handles", flush=True)
                    if sizes[-1] > sizes[0] + 16:
                        raise AssertionError(f"resource growth: {sizes}")
                    Path(path + ".go").touch()
                if child.wait(timeout=15):
                    raise AssertionError("client shutdown")
            finally:
                if child.poll() is None:
                    child.kill()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--requests", type=int, default=100000)
    args = parser.parse_args()
    if args.requests < 1000 or args.requests % 100:
        parser.error("requests must be a multiple of 100 and at least 1000")
    run(args.requests // 100)
