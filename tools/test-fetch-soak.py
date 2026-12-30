"""Mixed-origin fetch, timeout recovery and resource use in one long-lived client."""
import argparse
import json
import os
from pathlib import Path
import runpy
import socket
import subprocess
import tempfile
import time

memory = runpy.run_path(str(Path(__file__).with_name("test-runtime-memory.py")))
server, sample, BBUN = (memory[k] for k in ("server", "sample", "BBUN"))


def handles(pid):
    if os.name == "nt":
        # A cold PowerShell startup can outlast the five-second idle
        # timeout. Count live handles directly while both pools are warm.
        import ctypes
        from ctypes import wintypes as win
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel.OpenProcess.argtypes = (win.DWORD, win.BOOL, win.DWORD)
        kernel.OpenProcess.restype = win.HANDLE
        kernel.GetProcessHandleCount.argtypes = (win.HANDLE, ctypes.POINTER(win.DWORD))
        kernel.GetProcessHandleCount.restype = win.BOOL
        kernel.CloseHandle.argtypes = (win.HANDLE,)
        kernel.CloseHandle.restype = win.BOOL
        query_limited_information = 0x1000
        proc = kernel.OpenProcess(query_limited_information, False, pid)
        if not proc:
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            count = win.DWORD()
            if not kernel.GetProcessHandleCount(proc, ctypes.byref(count)):
                raise ctypes.WinError(ctypes.get_last_error())
            return count.value
        finally:
            kernel.CloseHandle(proc)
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
    const duration=@DURATION, start=Bun.nanoseconds();
    let next=0, checkpoint=0, completed=0;
    for(let n=1;duration ? Bun.nanoseconds()-start<duration : n<=@COUNT;n++){
        const jobs=[];
        for(let k=0;k<100;k++){
            if(k<10) jobs.push(fetch(slow+"slow",{signal:AbortSignal.timeout(5)})
                .then(()=>{throw Error("timeout missed")},e=>e.name));
            else jobs.push(fetch(fast+"ok").then(r=>r.text()));
        }
        const values=await Promise.all(jobs);
        if(values.join("")!=="TimeoutError".repeat(10)+"ok".repeat(90))throw Error("bad outcome");
        completed=n;
        if(duration) await Bun.sleep(980);
        if(duration ? Bun.nanoseconds()-start>=next && next<duration : n===@WARM || n===@HALF || n===@COUNT){
            next+=900000000000;
            checkpoint++;
            await Bun.sleep(100);
            if(await (await fetch(slow+"ok")).text()!=="ok")throw Error("recovery");
            fs.writeFileSync(base+checkpoint,String(n));
            while(!fs.existsSync(base+checkpoint+".go")) Bun.sleepSync(5);
            if(fs.existsSync(base+"abort"))break;
        }
    }
    fs.writeFileSync(base+"done",String(completed));
    for(const url of [fast,slow]) await (await fetch(url+"stop")).text();
"""


def run(count, seconds=0):
    with tempfile.TemporaryDirectory() as folder, server(ORIGIN) as fast, server(ORIGIN) as slow:
        base = os.path.join(folder, "ready")
        source = CLIENT.replace("@BASE", json.dumps(base)).replace("@DURATION", str(seconds * 10**9))
        for key, port in [("@FAST", fast), ("@SLOW", slow)]:
            source = source.replace(key, f'"http://127.0.0.1:{port}/"')
        for key, step in zip(("@WARM", "@HALF", "@COUNT"), (count // 5, count // 2, count)):
            source = source.replace(key, str(step))
        readings, sizes = [], []
        env = dict(os.environ, BBUN_TRACE_FETCH="1")
        with tempfile.TemporaryFile(mode="w+", encoding="utf-8") as trace, subprocess.Popen(
                [BBUN, "-e", source], env=env, stderr=trace) as child:
            try:
                checkpoint = 0
                while True:
                    checkpoint += 1
                    path = base + str(checkpoint)
                    deadline = time.monotonic() + (1100 if seconds else max(90, count * 0.2))
                    while not Path(path).exists():
                        if Path(base + "done").exists():
                            if child.wait(timeout=15) or len(readings) != ((seconds+899)//900 if seconds else 3):
                                raise AssertionError("incomplete client run")
                            print(f"Completed {int(Path(base + 'done').read_text()) * 100} requests", flush=True)
                            return
                        if child.poll() is not None or time.monotonic() > deadline:
                            raise AssertionError(f"client failed before checkpoint {checkpoint}")
                        time.sleep(.1 if seconds else .02)
                    step = int(Path(path).read_text())
                    sizes.append(handles(child.pid))
                    sample("mixed fetch", child.pid, step * 100, readings)
                    print(f"{step * 10} timeouts, {sizes[-1]} descriptors/handles", flush=True)
                    if sizes[-1] > sizes[0] + 16:
                        raise AssertionError(f"resource growth: {sizes}")
                    if seconds:
                        # Drop an incomplete upload. The next wave reuses the same origin.
                        with socket.create_connection(("127.0.0.1", fast), timeout=5) as sock:
                            sock.sendall(b"POST / HTTP/1.1\r\nHost: localhost\r\nContent-Length: 42\r\n\r\nx")
                        memory["wire"]["check_https"]()
                    Path(path + ".go").touch()
            except Exception:
                # On a leak the client is waiting at the checkpoint. Ask it to
                # close both origins and flush the bounded event queue.
                Path(base + "abort").touch()
                Path(base + str(checkpoint) + ".go").touch()
                try:
                    child.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait()
                trace.seek(0)
                diagnostics = trace.read()
                memory["wire"]["save_fetch_trace"](diagnostics)
                print("\n".join(x for x in diagnostics.splitlines() if not x.startswith("bbun-fetch ")))
                raise
            finally:
                if child.poll() is None:
                    child.kill()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--requests", type=int, default=100000)
    parser.add_argument("--hours", type=int, choices=range(1, 25), help="paced soak, overrides --requests")
    args = parser.parse_args()
    if args.requests < 1000 or args.requests % 100:
        parser.error("requests must be a multiple of 100 and at least 1000")
    run(args.requests // 100, (args.hours or 0) * 3600)
