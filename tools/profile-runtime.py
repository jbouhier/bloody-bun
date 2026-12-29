"""Compare scheduling and allocation workloads across two bbun builds."""
import contextlib
import http.client
import os
import runpy
import statistics
import subprocess
import time
from pathlib import Path

web = runpy.run_path(str(Path(__file__).with_name("test-web.py")))
binary = web["BBUN"]


def timers():
    # A queue of future timers plus ready microtasks forces the scheduler to
    # select the next job repeatedly while the earliest timer stays live.
    source = """
        const keep=[];
        const start=Bun.nanoseconds();
        for(let i=0;i<5000;i++) keep.push(setTimeout(()=>{},60000+i));
        let n=0;
        function next(){
            if(++n<5000) queueMicrotask(next);
            else {
                for(const t of keep) clearTimeout(t);
                console.log((Bun.nanoseconds()-start)/1000000);
            }
        }
        queueMicrotask(next);
    """
    samples = [float(subprocess.check_output([binary, "-e", source], timeout=30)) for _ in range(5)]
    print(f"5,000 timers + 5,000 microtasks, median {statistics.median(samples):.1f} ms")


def requests(allocate, reuse):
    source = """
        const kept=[];
        for(let i=0;i<@LIVE;i++) kept.push({n:i});
        const s=Bun.serve({port:0,fetch(req,server){
            if(req.url.endsWith("/stop")) server.stop();
            for(let i=0;i<@TEMP;i++){
                const x={value:i};
                x.self=x;
            }
            return new Response("ok");
        }});
        console.log(s.port);
    """.replace("@LIVE", "1500" if allocate else "0").replace("@TEMP", "120" if allocate else "0")
    with web["server"](source) as port, contextlib.closing(
        http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    ) as conn:
        def get(path):
            conn.request("GET", path, headers={} if reuse else {"Connection": "close"})
            assert conn.getresponse().read() == b"ok"

        samples = []
        for batch in range(6):
            start = time.perf_counter()
            for _ in range(300):
                get("/")
            if batch:
                samples.append(300 / (time.perf_counter() - start))
        get("/stop")
    name = "cyclic allocations" if allocate else "small responses"
    mode = "persistent" if reuse else "close"
    print(f"{name}, {mode}, median {statistics.median(samples):.0f} requests/s")


if __name__ == "__main__":
    print(os.path.abspath(binary))
    timers()
    requests(False, False)
    requests(False, True)
    requests(True, False)
    requests(True, True)
