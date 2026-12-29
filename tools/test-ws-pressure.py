"""Loopback tests for WebSocket backpressure, slot reuse and client lifecycle."""
import contextlib
import http.client
from pathlib import Path
import runpy
import socket
import subprocess

wire = runpy.run_path(str(Path(__file__).with_name("test-web.py")))
server, frame, read_frame = (wire[name] for name in ("server", "frame", "read_frame"))
CLOSE = b"\x03\xe8"


@contextlib.contextmanager
def peer(port, slow=False):
    with socket.socket() as sock:
        if slow:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
        sock.settimeout(5)
        sock.connect(("127.0.0.1", port))
        sock.sendall((
            f"GET / HTTP/1.1\r\nHost: localhost:{port}\r\n"
            "Upgrade: websocket\r\nConnection: Upgrade\r\n"
            "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        ).encode())
        with sock.makefile("rb") as reader:
            assert reader.readline().startswith(b"HTTP/1.1 101")
            assert http.client.parse_headers(reader)["Upgrade"].lower() == "websocket"
            yield sock, reader


def get(port, path):
    with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as conn:
        conn.request("GET", path)
        response = conn.getresponse()
        assert response.status == 200
        return response.read()


def check_pressure():
    with server("""
        const block=new Uint8Array(65536);
        let state="waiting";
        const s=Bun.serve({port:0,fetch(req,server){
            if(server.upgrade(req)) return;
            if(req.url.endsWith("/stop")) server.stop();
            return new Response(state);
        },websocket:{message(ws,msg){
            if(msg==="flood"){
                for(let i=0;i<128;i++) ws.send(block);
                state="queued";
                ws.close(1000,"done");
                return;
            }
            if(msg==="overflow"){
                for(let i=0;i<260;i++) ws.send(block);
                state="overflow";
                return;
            }
            ws.send(msg);
        }}});
        console.log(s.port);
    """) as port:
        with peer(port, slow=True) as (slow, reader):
            slow.sendall(frame(1, b"flood"))
            # Wait for the first header, then hold the receive window shut.
            header = b"\x82\x7f" + (65536).to_bytes(8, "big")
            assert reader.read(10) == header
            assert get(port, "/") == b"queued"
            with peer(port) as (fast, other):
                fast.sendall(frame(1, b"responsive"))
                assert read_frame(other) == (1, b"responsive")
                fast.sendall(frame(8, CLOSE))
                fast.shutdown(socket.SHUT_WR)
                assert read_frame(other) == (8, CLOSE)
            # Every partial send must resume at its original byte offset.
            slow.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 131072)
            block = bytes(65536)
            assert reader.read(65536) == block
            for _ in range(127):
                assert reader.read(10) == header
                assert reader.read(65536) == block
            assert read_frame(reader) == (8, CLOSE + b"done")
            assert reader.read(1) == b""
        with peer(port) as (sock, reader):
            sock.sendall(frame(1, b"overflow"))
            assert reader.read(1) == b""
        assert get(port, "/stop") == b"overflow"


def check_churn():
    with server("""
        let stale=null,closed=0;
        const s=Bun.serve({port:0,fetch(req,server){
            if(server.upgrade(req)) return;
            server.stop();
            return new Response(String(closed));
        },websocket:{
            open(ws){
                if(stale){
                    stale.send("wrong peer");
                    stale.close();
                    ws.send(String(stale.readyState));
                }
            },
            close(ws){if(!stale) stale=ws;closed++}
        }});
        console.log(s.port);
    """) as port:
        for n in range(512):
            with peer(port) as (sock, reader):
                if n:
                    assert read_frame(reader) == (1, b"3")
                sock.sendall(frame(8, CLOSE))
                assert read_frame(reader) == (8, CLOSE)
                assert reader.read(1) == b""
        assert get(port, "/stop") == b"512"


def check_clients():
    # Cancel a DNS lookup, then reuse its slot. A late completion must
    # never replace the new peer's descriptor or deliver a second close.
    source = """
        const server=Bun.serve({port:0,fetch(req,s){
            if(s.upgrade(req)) return;
            return new Response("no");
        },websocket:{message(ws,data){ws.send(data)}}});
        const old=new WebSocket("ws://localhost:"+server.port+"/");
        old.onclose=()=>{
            console.log("cancelled");
            setTimeout(()=>{
                const ws=new WebSocket("ws://localhost:"+server.port+"/");
                ws.onopen=()=>{old.close();ws.send("ok")};
                ws.onmessage=e=>{console.log(e.data);ws.close(1000,"done")};
                ws.onclose=e=>{console.log(e.code,e.reason);server.stop()};
            },0);
        };
        old.close();
    """
    output = subprocess.check_output([wire["BBUN"], "-e", source], text=True, timeout=8)
    assert output.splitlines() == ["cancelled", "ok", "1000 done"], output
    with socket.socket() as reserved:
        reserved.bind(("127.0.0.1", 0))
        source = """
            const ws=new WebSocket("ws://127.0.0.1:@PORT/");
            ws.onerror=()=>console.log("error");
            ws.onclose=e=>console.log(ws.readyState,e.code);
            console.log("started");
        """.replace("@PORT", str(reserved.getsockname()[1]))
        output = subprocess.check_output([wire["BBUN"], "-e", source], text=True, timeout=8)
        assert output.splitlines() == ["started", "error", "3 1006"], output


if __name__ == "__main__":
    check_pressure()
    check_churn()
    check_clients()
