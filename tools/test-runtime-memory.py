"""Measure process memory after warmup. Run from the project root with a built bbun."""
import contextlib
import http.client
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
import time

wire = runpy.run_path(str(Path(__file__).with_name("test-web.py")))
BBUN, server = wire["BBUN"], wire["server"]
# Exercise the optimized JSON path at its exact cutoff.
ROWS = json.dumps([dict(id=i, name="widget", ok=True) for i in range(96)],
                  separators=(",", ":")).ljust(4096)
assert len(ROWS) == 4096
STEPS = (2000, 5000, 10000)


def rss(pid):
    if os.name == "nt":
        command = ["powershell", "-NoProfile", "-Command", f"(Get-Process -Id {pid}).WorkingSet64"]
        return int(subprocess.check_output(command)) / 1024**2
    return int(subprocess.check_output(["ps", "-p", str(pid), "-o", "rss="])) / 1024


def sample(name, pid, count, readings):
    current = rss(pid)
    readings.append(current)
    print(f"{name}, {count} iterations, {current:.1f} MiB", flush=True)
    if current > 256 or current - readings[0] > 10:
        raise AssertionError(f"{name} memory did not stabilize: {readings}")


def check_server():
    source = """
        const data=@JSON;
        let keep;
        const s=Bun.serve({port:0,fetch(req,s){
            if(req.url.endsWith("/stop")){
                s.stop();
                return new Response(keep.name+keep.id);
            }
            const rows=JSON.parse(data);
            if(!keep) keep=rows[37];
            return new Response(String(rows.length));
        }});
        console.log(s.port);
    """.replace("@JSON", json.dumps(ROWS))
    with server(source, with_pid=True) as (port, pid):
        with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as conn:
            readings = []
            for count in range(1, STEPS[-1] + 1):
                conn.request("GET", "/")
                assert conn.getresponse().read() == b"96"
                if count in STEPS:
                    # Process sampling can outlast the five-second idle
                    # timeout on cold Windows runners. Reconnect between
                    # batches but keep the server and its heap alive.
                    conn.close()
                    sample("server JSON", pid, count, readings)
            conn.request("GET", "/stop")
            assert conn.getresponse().read() == b"widget37"


def check_script(timer):
    # Like Bun's gc-controller-cadence tests, mix short-lived byte allocations
    # with objects. The process pauses at each checkpoint while we sample it.
    common = """
        const fs=require("fs"), base=@PATH, data=@JSON;
        const kept=[];
        function step(i){
            const rows=JSON.parse(data);
            const view=new Uint8Array(8192);
            view[0]=i%251;
            const row=rows[i%96];
            if(i%1000===0) kept.push(()=>row.id+view[0]);
            if(i===2000 || i===5000 || i===10000){
                for(let k=0;k<kept.length;k++){
                    const n=(k+1)*1000;
                    if(kept[k]()!==(n%96)+(n%251)) throw Error("lost row or buffer");
                }
                fs.writeFileSync(base+i,"ready");
                while(!fs.existsSync(base+i+".go")) Bun.sleepSync(2);
            }
        }
    """
    source = common + ("""
        let i=0;
        function next(){
            step(++i);
            if(i<10000) queueMicrotask(next);
        }
        setTimeout(next,0);
    """ if timer else """
        for(let i=1;i<=10000;i++) step(i);
    """)
    name = "timer and microtasks" if timer else "standalone loop"
    with tempfile.TemporaryDirectory() as folder:
        base = os.path.join(folder, "step")
        source = source.replace("@PATH", json.dumps(base)).replace("@JSON", json.dumps(ROWS))
        with subprocess.Popen([BBUN, "-e", source]) as child:
            readings = []
            try:
                for count in STEPS:
                    deadline = time.monotonic() + 45
                    while not Path(base + str(count)).exists():
                        if child.poll() is not None or time.monotonic() > deadline:
                            raise AssertionError(f"{name} failed before checkpoint {count}")
                        time.sleep(0.01)
                    sample(name, child.pid, count, readings)
                    Path(base + str(count) + ".go").touch()
                assert child.wait(timeout=10) == 0
            finally:
                if child.poll() is None:
                    child.kill()
                    child.wait()


if __name__ == "__main__":
    check_server()
    check_script(False)
    check_script(True)
