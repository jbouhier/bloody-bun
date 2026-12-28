"""Wire-level checks for bbun's HTTP server, using only Python's standard library."""
import contextlib
import http.client
import os
import socket
import subprocess
import time

BBUN = os.environ.get("BBUN", "build/bin/bbun")


@contextlib.contextmanager
def server(source):
    with subprocess.Popen([BBUN, "-e", source], stdout=subprocess.PIPE, text=True) as proc:
        try:
            port = int(proc.stdout.readline())
            yield port
            assert proc.wait(timeout=5) == 0
        finally:
            if proc.poll() is None:
                proc.kill()


def check_stream():
    with server("""
        const s=Bun.serve({port:0,fetch(req,server){
            server.stop();
            let n=0;
            return new Response(new ReadableStream({async pull(c){
                if(n++===0){c.enqueue("first");return}
                await Bun.sleep(350);
                c.enqueue(new Uint8Array([0,255]));
                c.close();
            }}),{headers:{"Content-Length":"42"}});
        }});
        console.log(s.port);
    """) as port:
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        conn.request("GET", "/")
        response = conn.getresponse()
        assert response.chunked and response.getheader("content-length") is None
        assert response.read(5) == b"first"
        start = time.monotonic()
        assert response.read() == bytes([0, 255])
        assert time.monotonic() - start > 0.15, "response was buffered"
        conn.close()


if __name__ == "__main__":
    check_stream()
