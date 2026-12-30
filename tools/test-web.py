"""Wire-level checks for bbun's HTTP server, using only Python's standard library."""
import concurrent.futures
import contextlib
import hashlib
import http.client
import http.server
import json
import math
import os
from pathlib import Path
import shutil
import socket
import ssl
import statistics
import subprocess
import sys
import tempfile
import time

BBUN = os.environ.get("BBUN", "build/bin/bbun.exe" if os.name == "nt" else "build/bin/bbun")


@contextlib.contextmanager
def server(source, with_pid=False):
    with subprocess.Popen([BBUN, "-e", source], stdout=subprocess.PIPE, text=True) as proc:
        try:
            port = int(proc.stdout.readline())
            yield (port, proc.pid) if with_pid else port
            assert proc.wait(timeout=5) == 0
        finally:
            if proc.poll() is None:
                proc.kill()


def check_stream():
    with server("""
        let release;
        const gate=new Promise(resolve=>{release=resolve});
        const s=Bun.serve({port:0,fetch(req,server){
            if(req.url.endsWith("/release")){
                release();
                server.stop();
                return new Response("released");
            }
            let n=0;
            return new Response(new ReadableStream({async pull(c){
                if(n++===0){c.enqueue("first");return}
                await gate;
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
        with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as fast:
            fast.request("GET", "/release")
            assert fast.getresponse().read() == b"released"
        assert response.read() == bytes([0, 255])
        assert time.monotonic() - start > 0.15, "response was buffered"
        conn.close()


def frame(opcode, data, fin=True):
    assert len(data) < 126
    mask = os.urandom(4)
    header = bytes([(128 if fin else 0) | opcode, 128 | len(data)])
    return header + mask + bytes(v ^ mask[i % 4] for i, v in enumerate(data))


def read_frame(stream):
    opcode, size = stream.read(2)
    assert opcode & 128 and size < 126
    return opcode & 15, stream.read(size)


def check_websocket():
    with server("""
        const s=Bun.serve({port:0,fetch(req,server){
            if (server.upgrade(req,{data:"echo:"})) return;
            if(req.url.endsWith("/stop")) server.stop();
            return new Response("http");
        },websocket:{
            open(ws){ws.send("ready")},
            message(ws,data){ws.send(typeof data==="string"?ws.data+data:data)},
            close(ws,code){console.log("closed",code)}
        }});
        console.log(s.port);
    """) as port:
        def connect():
            sock = socket.create_connection(("127.0.0.1", port), timeout=4)
            sock.sendall((
                f"GET / HTTP/1.1\r\nHost: localhost:{port}\r\n"
                "Upgrade: websocket\r\nConnection: keep-alive, Upgrade\r\n"
                "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n"
                "Sec-WebSocket-Version: 13\r\n\r\n"
            ).encode())
            reader = sock.makefile("rb")
            assert reader.readline().startswith(b"HTTP/1.1 101")
            headers = http.client.parse_headers(reader)
            assert headers["Sec-WebSocket-Accept"] == "s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
            assert read_frame(reader) == (1, b"ready")
            return sock, reader

        a, ar = connect()
        b, br = connect()
        with a, b, ar, br:
            a.sendall(frame(1, b"hel", False) + frame(9, b"?") + frame(0, b"lo"))
            b.sendall(frame(2, bytes([0, 255])))
            assert read_frame(ar) == (10, b"?")
            assert read_frame(ar) == (1, b"echo:hello")
            assert read_frame(br) == (2, bytes([0, 255]))
            b.sendall(bytes([129, 1, 65]))  # Unmasked client text must fail.
            assert read_frame(br) == (8, bytes([3, 234]))
            close = bytes([3, 232]) + b"done"
            a.sendall(frame(8, close))
            assert read_frame(ar) == (8, close)
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=4)
        conn.request("GET", "/stop")
        assert conn.getresponse().read() == b"http"
        conn.close()



def check_keep_alive():
    with server("""
        const s=Bun.serve({port:0,async fetch(req,server){
            if(req.url.endsWith("/stop")) server.stop();
            if(req.url.endsWith("/close")) return new Response("bye",{headers:{Connection:"close"}});
            if(req.url.endsWith("/empty")) return new Response(null,{status:204});
            if(req.url.endsWith("/stream")) return new Response(new ReadableStream({
                start(c){c.enqueue("abc");c.close()}
            }));
            if(req.method==="POST"){await Bun.sleep(10);return new Response(await req.text())}
            return new Response("hello");
        }});
        console.log(s.port);
    """) as port, contextlib.ExitStack() as stack:
        def connect():
            sock = stack.enter_context(socket.create_connection(("127.0.0.1", port), timeout=4))
            return sock, stack.enter_context(sock.makefile("rb"))

        def expect(reader, body, status=200):
            assert reader.readline().startswith(f"HTTP/1.1 {status} ".encode())
            headers = http.client.parse_headers(reader)
            assert reader.read(len(body)) == body
            return headers

        # A pending POST followed by a complete HEAD and a partial GET.
        sock, reader = connect()
        sock.sendall(b"POST / HTTP/1.1\r\nHost: localhost\r\nContent-Length: 3\r\n\r\none"
                     b"HEAD / HTTP/1.1\r\nHost: localhost\r\n\r\nGET /em")
        expect(reader, b"one")
        assert expect(reader, b"")["Content-Length"] == "5"
        sock.sendall(b"pty HTTP/1.1\r\nHost: localhost\r\n\r\n"
                     b"GET / HTTP/1.1\r\nHost: localhost\r\nConnection: keep-alive, ClOsE\r\n\r\n")
        expect(reader, b"", 204)
        assert expect(reader, b"hello")["Connection"].lower() == "close"
        assert reader.read(1) == b""

        with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=4)) as conn:
            conn.connect()
            original = conn.sock
            for path, body in [("/stream", b"abc"), ("/", b"hello"), ("/close", b"bye")]:
                conn.request("GET", path)
                assert conn.sock is original
                assert conn.getresponse().read() == body
            assert conn.sock is None

        idle, idle_reader = connect()
        idle.sendall(b"GET / HTTP/1.1\r\nHost: localhost\r\n\r\n")
        assert expect(idle_reader, b"hello").get("Connection", "").lower() != "close"
        stopper, stop_reader = connect()
        stopper.sendall(b"GET /stop HTTP/1.1\r\nHost: localhost\r\n\r\n")
        expect(stop_reader, b"hello")
        assert idle_reader.read(1) == b""


def check_idle_capacity():
    if os.name == "posix":
        import resource
        soft, _ = resource.getrlimit(resource.RLIMIT_NOFILE)
        if soft != resource.RLIM_INFINITY and soft < 1088:
            print("Skipping full connection table test, low descriptor limit")
            return
    with server("""
        const s=Bun.serve({port:0,fetch(req,s){
            if(req.url.endsWith("/stop")) s.stop();
            return new Response("ok");
        }});
        console.log(s.port);
    """) as port, contextlib.ExitStack() as stack:
        for i in range(1024):
            conn = stack.enter_context(contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=4)))
            conn.request("GET", "/")
            assert conn.getresponse().read() == b"ok"
            if i == 0:
                oldest = conn.sock
        # The oldest idle peer must yield before its five-second expiry.
        oldest.settimeout(2)
        assert oldest.recv(1) == b""
        with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=3)) as fresh:
            fresh.request("GET", "/stop")
            assert fresh.getresponse().read() == b"ok"


def check_fetch_batch(waves=2):
    # Hold the entire burst open, then send replies in reverse order.
    # Every subsequent wave must use exactly the same 512 connections.
    with socket.create_server(("127.0.0.1", 0), backlog=512) as listener:
        listener.settimeout(8)
        source = """
            for(let wave=0;wave<@WAVES;wave++){
                const jobs=[];
                for(let i=0;i<512;i++) jobs.push(fetch("@URL"+wave+"/"+i).then(r=>r.text()));
                const data=await Promise.all(jobs);
                for(let i=0;i<512;i++) if(data[i]!==wave+"/"+i) throw Error("wrong fetch response");
                console.log(wave);
            }
            console.log(await (await fetch("@URLend",{keepalive:false})).text());
        """.replace("@URL", f"http://127.0.0.1:{listener.getsockname()[1]}/").replace("@WAVES", str(waves))
        with contextlib.ExitStack() as stack:
            trace = stack.enter_context(tempfile.TemporaryFile(mode="w+", encoding="utf-8"))
            proc = stack.enter_context(subprocess.Popen(
                [BBUN, "-e", source], stdout=subprocess.PIPE, stderr=trace, text=True,
                env=dict(os.environ, BBUN_TRACE_FETCH="1")))
            stack.callback(proc.kill)
            # Drain the accept queue before allocating buffered readers. Some
            # hosts cap the effective listen backlog below the requested 512.
            sockets = []
            try:
                for _ in range(512):
                    sockets.append(stack.enter_context(listener.accept()[0]))
            except TimeoutError as error:
                trace.seek(0)
                diagnostics = trace.read()
                save_fetch_trace(diagnostics)
                detail = [s for s in diagnostics.splitlines() if not s.startswith("bbun-fetch ")]
                raise TimeoutError(f"Accepted {len(sockets)}/512 connections, client status {proc.poll()}, "
                                   f"diagnostics {detail[-3:]}") from error
            peers = []
            for peer in sockets:
                peer.settimeout(5)
                peers.append((peer, stack.enter_context(peer.makefile("rb"))))
            for wave in range(waves):
                replies = []
                for peer, reader in peers:
                    line = reader.readline()
                    assert line.startswith(f"GET /{wave}/".encode()), line
                    headers = http.client.parse_headers(reader)
                    assert headers.get("Connection", "").lower() != "close"
                    assert headers.get_all("Accept-Encoding") == ["br"], headers
                    replies.append((peer, line.split()[1][1:]))
                for peer, body in reversed(replies):
                    peer.sendall(f"HTTP/1.1 200 OK\r\nContent-Length: {len(body)}\r\n\r\n".encode() + body)
            peer = stack.enter_context(listener.accept()[0])
            peer.settimeout(5)
            reader = stack.enter_context(peer.makefile("rb"))
            assert reader.readline().startswith(b"GET /end ")
            assert http.client.parse_headers(reader)["Connection"].lower() == "close"
            peer.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok")
            output, _ = proc.communicate(timeout=5)
            if proc.returncode or output.splitlines() != [*map(str, range(waves)), "ok"]:
                trace.seek(0)
                save_fetch_trace(trace.read())
                raise AssertionError(f"Client status {proc.returncode}, completed waves {output!r}")


def check_truncated_clones():
    # The second branch starts reading only after the first one failed.
    with socket.create_server(("127.0.0.1", 0)) as listener:
        listener.settimeout(6)
        source = """
            const r=await fetch("http://127.0.0.1:@PORT/");
            const copy=r.clone();
            for(const branch of [r,copy]) {
                try {await branch.text();console.log("unexpected EOF")}
                catch(e) {console.log(e.name)}
            }
        """.replace("@PORT", str(listener.getsockname()[1]))
        with contextlib.ExitStack() as stack:
            proc = stack.enter_context(subprocess.Popen([BBUN, "-e", source], stdout=subprocess.PIPE, text=True))
            stack.callback(proc.kill)
            with listener.accept()[0] as peer:
                peer.settimeout(5)
                with peer.makefile("rb") as request:
                    assert request.readline().startswith(b"GET / ")
                    http.client.parse_headers(request)
                    peer.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 7\r\n\r\nabc")
            output, _ = proc.communicate(timeout=6)
            assert proc.returncode == 0 and output.splitlines() == ["TypeError", "TypeError"], output


def check_stalled_bodies():
    # Hold every response after its headers. Only a request to a second
    # origin can release these reads, even if all 64 are already pending.
    with socket.create_server(("127.0.0.1", 0), backlog=128) as listener, \
            socket.create_server(("127.0.0.1", 0)) as control:
        listener.settimeout(8)
        control.settimeout(8)
        source = """
            const requests=[];
            for(let i=0;i<64;i++) requests.push(fetch("http://127.0.0.1:@PORT/"+i));
            const responses=await Promise.all(requests);
            const bodies=responses.map(r=>r.text());
            const fast=await fetch("http://127.0.0.1:@CONTROL/release");
            if(await fast.text()!=="go") throw Error("control response");
            const data=await Promise.all(bodies);
            if(data.join("")!=="ok".repeat(64)) throw Error("body");
            console.log("done");
        """.replace("@PORT", str(listener.getsockname()[1])).replace("@CONTROL", str(control.getsockname()[1]))
        with contextlib.ExitStack() as stack:
            proc = stack.enter_context(subprocess.Popen([BBUN, "-e", source], stdout=subprocess.PIPE, text=True))
            stack.callback(proc.kill)
            peers = []
            for _ in range(64):
                peer = stack.enter_context(listener.accept()[0])
                peer.settimeout(5)
                request = stack.enter_context(peer.makefile("rb"))
                assert request.readline().startswith(b"GET /")
                http.client.parse_headers(request)
                peer.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n")
                peers.append(peer)
            with control.accept()[0] as fast:
                fast.settimeout(5)
                with fast.makefile("rb") as request:
                    assert request.readline().startswith(b"GET /release ")
                    http.client.parse_headers(request)
                    fast.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\ngo")
            for peer in reversed(peers):
                peer.sendall(b"ok")
            output, _ = proc.communicate(timeout=6)
            assert proc.returncode == 0 and output.strip() == "done", output


def check_abandoned_body():
    # Adapted from Bun's fetch-stream-cancel-leak and response-finalizer
    # cases. Observe the socket close while the client process is still live.
    with socket.create_server(("127.0.0.1", 0)) as upstream:
        upstream.settimeout(5)
        source = """
            const s=Bun.serve({port:0,async fetch(req,s){
                if(req.url.endsWith("/drop")) {
                    const r=await fetch("http://127.0.0.1:@PORT/");
                    return new Response(String(r.status));
                }
                if(req.url.endsWith("/stop")) s.stop();
                for(let i=0;i<3000;i++){const obj={i};}
                return new Response("ok");
            }});
            console.log(s.port);
        """.replace("@PORT", str(upstream.getsockname()[1]))
        with server(source) as port:
            with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=6)) as conn:
                conn.request("GET", "/drop")
                with upstream.accept()[0] as peer:
                    peer.settimeout(5)
                    with peer.makefile("rb") as request:
                        assert request.readline().startswith(b"GET / ")
                        http.client.parse_headers(request)
                        peer.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 50000\r\n\r\n")
                        assert conn.getresponse().read() == b"200"
                        for _ in range(3):
                            conn.request("GET", "/gc")
                            assert conn.getresponse().read() == b"ok"
                        try:
                            assert request.read(1) == b""
                        except ConnectionResetError:
                            pass
                conn.request("GET", "/stop")
                assert conn.getresponse().read() == b"ok"


def check_file_overlap():
    if not hasattr(os, "mkfifo"):
        return
    with tempfile.TemporaryDirectory() as tmp:
        pipe = os.path.join(tmp, "gate")
        os.mkfifo(pipe)
        source = """
            const path=@PATH;
            setTimeout(()=>Bun.write(path,"ready"),20);
            console.log(await Bun.file(path).text());
        """.replace("@PATH", json.dumps(pipe))
        output = subprocess.check_output([BBUN, "-e", source], timeout=6, text=True)
        assert output.strip() == "ready", output


def check_outbound_overlap(fixed=False, reader=False):
    # Control the upstream response from this process. The other requests
    # must finish before we send either the headers or the final chunk.
    with socket.create_server(("127.0.0.1", 0)) as upstream, tempfile.TemporaryDirectory() as tmp:
        upstream.settimeout(8)
        url = f"http://127.0.0.1:{upstream.getsockname()[1]}/"
        source = """
            const file=@FILE;
            let reading=false;
            const s=Bun.serve({port:0,async fetch(req,server){
                if(req.url.endsWith("/slow")){
                    if(@READER){
                        // The read promise is the only remaining owner during GC.
                        const part=await fetch("@URL").then(r=>{
                            const pending=r.body.getReader().read();
                            reading=true;
                            return pending;
                        });
                        return new Response(part.done?"early EOF":part.value);
                    }
                    const r=await fetch("@URL");
                    reading=true;
                    return new Response(await r.text());
                }
                if(req.url.endsWith("/file")){
                    const entries=await Bun.dns.lookup("localhost",{family:4});
                    const address=entries[0];
                    await Bun.write(file,address.address);
                    const saved=await Bun.file(file).text();
                    return new Response(saved+"/"+address.family+"/"+address.ttl);
                }
                if(req.url.endsWith("/stop")) server.stop();
                const garbage=[];
                for(let i=0;i<2000;i++) garbage.push({i});
                return new Response(reading?"reading":"waiting");
            }});
            console.log(s.port);
        """.replace("@READER", json.dumps(reader)).replace("@URL", url)
        source = source.replace("@FILE", json.dumps(os.path.join(tmp, "lookup.txt")))
        with server(source) as port:
            def get(path):
                with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as conn:
                    conn.request("GET", path)
                    result = conn.getresponse()
                    assert result.status == 200, result.read()
                    return result.read()

            with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=8)) as slow:
                slow.request("GET", "/slow")
                peer, _ = upstream.accept()
                with peer:
                    peer.settimeout(5)
                    with peer.makefile("rb") as request:
                        assert request.readline().startswith(b"GET / ")
                        http.client.parse_headers(request)
                        assert get("/state") == b"waiting"
                        assert get("/file") == b"127.0.0.1/4/0"
                        # Withhold every body byte until fetch has resolved.
                        framing = b"Content-Length: 6" if fixed else b"Transfer-Encoding: chunked"
                        peer.sendall(b"HTTP/1.1 200 OK\r\n" + framing + b"\r\n\r\n")
                        deadline = time.monotonic() + 5
                        while get("/state") != b"reading":
                            assert time.monotonic() < deadline, "fetch did not deliver headers"
                            time.sleep(0.005)
                        if reader:
                            for _ in range(3):
                                assert get("/state") == b"reading"
                        assert get("/stop") == b"reading"
                        peer.sendall(b"abcdef" if fixed else b"3\r\nabc\r\n3\r\ndef\r\n0\r\n\r\n")
                        assert slow.getresponse().read() == b"abcdef"


def check_node_upload(cert=None, key=None):
    # An independent peer gates each write. Waiting for end() before
    # transmitting the head or first bytes deadlocks this exchange.
    with socket.create_server(("127.0.0.1", 0)) as listener:
        listener.settimeout(5)
        source = """
            const http=require("@MODULE")
            const ca=@CA
            let secure=false
            const req=http.request({host:"127.0.0.1",port:@PORT,method:"POST",ca,
                headers:{Expect:"100-continue"}},res=>{
                let text=""
                res.on("data",chunk=>{
                    text+=chunk
                    if(text==="go") req.end("!")
                })
                res.on("end",()=>console.log(req.socket.localPort,text))
            })
            req.on("socket",socket=>socket.on("secureConnect",()=>{
                secure=socket.encrypted && socket.authorized
            }))
            req.on("continue",()=>{
                if(ca && !secure) throw new Error("expected verified TLS")
                req.write(Buffer.from([255,0]))
            })
            if(ca) ca[0]=0
            req.flushHeaders()
        """.replace("@PORT", str(listener.getsockname()[1]))
        source = source.replace("@MODULE", "node:https" if cert else "node:http")
        source = source.replace("@CA", "require('fs').readFileSync(" + json.dumps(cert) + ")" if cert else "undefined")
        with subprocess.Popen([BBUN, "-e", source], stdout=subprocess.PIPE, text=True) as proc:
            try:
                peer, addr = listener.accept()
                peer.settimeout(5)
                if cert:
                    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
                    context.load_cert_chain(cert, key)
                    context.set_alpn_protocols(["http/1.1"])
                    peer = context.wrap_socket(peer, server_side=True)
                    assert peer.selected_alpn_protocol() == "http/1.1"
                with peer, peer.makefile("rb") as request:
                    peer.settimeout(5)
                    assert request.readline() == b"POST / HTTP/1.1\r\n"
                    headers = http.client.parse_headers(request)
                    assert headers.get("expect") == "100-continue"
                    assert headers.get("transfer-encoding") == "chunked"
                    assert headers.get("content-length") is None
                    peer.sendall(b"HTTP/1.1 100 Continue\r\n\r\n")
                    assert request.read(7) == b"2\r\n\xff\x00\r\n"
                    peer.sendall(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n2\r\ngo\r\n")
                    assert request.read(11) == b"1\r\n!\r\n0\r\n\r\n"
                    peer.sendall(b"1\r\n!\r\n0\r\n\r\n")
                    output, _ = proc.communicate(timeout=5)
                    assert proc.returncode == 0 and output.strip() == f"{addr[1]} go!", output
            finally:
                if proc.poll() is None:
                    proc.kill()


def check_https_upload_abort(cert):
    # Hold the TLS handshake open until a request timeout interrupts it.
    # A blocking handshake would prevent the JavaScript timer from running.
    with socket.create_server(("127.0.0.1", 0)) as listener:
        listener.settimeout(5)
        source = """
            const https=require("https")
            const agent=new https.Agent({ca:require("fs").readFileSync(@CERT),maxSockets:1})
            const control=new AbortController()
            const req=https.request({host:"127.0.0.1",port:@PORT,method:"POST",agent,signal:control.signal})
            req.on("error",err=>console.log(err.code))
            req.on("close",()=>console.log(agent.totalSocketCount))
            req.setTimeout(500,()=>control.abort())
            req.flushHeaders()
        """.replace("@PORT", str(listener.getsockname()[1])).replace("@CERT", json.dumps(cert))
        with subprocess.Popen([BBUN, "-e", source], stdout=subprocess.PIPE, text=True) as proc:
            try:
                with listener.accept()[0] as peer:
                    peer.settimeout(4)
                    assert peer.recv(1) == b"\x16"
                    output, _ = proc.communicate(timeout=4)
                    assert proc.returncode == 0 and output.splitlines() == ["ABORT_ERR", "0"], output
            finally:
                if proc.poll() is None:
                    proc.kill()


def check_fetch_reader(fixed=False):
    with socket.create_server(("127.0.0.1", 0)) as listener:
        listener.settimeout(5)
        url = "http://127.0.0.1:" + str(listener.getsockname()[1])
        source = """
            const r=await fetch("@URL");
            const reader=r.body.getReader();
            const first=await reader.read();
            console.log(first.value.join(","));
            await reader.cancel();
            console.log((await reader.read()).done);
        """.replace("@URL", url)
        with subprocess.Popen([BBUN, "-e", source], stdout=subprocess.PIPE, text=True) as proc:
            try:
                peer, _ = listener.accept()
                with peer:
                    peer.settimeout(5)
                    request = b""
                    while b"\r\n\r\n" not in request:
                        piece = peer.recv(8192)
                        assert piece
                        request += piece
                    head = b"HTTP/1.1 200 OK\r\n"
                    peer.sendall(head + (b"Content-Length: 99\r\n\r\nabc" if fixed else
                                         b"Transfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n"))
                    # No terminal chunk. The reader must deliver data before EOF
                    # and cancellation must let the process exit on its own.
                    output, _ = proc.communicate(timeout=5)
                    assert proc.returncode == 0 and output == "97,98,99\ntrue\n", output
            finally:
                if proc.poll() is None:
                    proc.kill()


def check_collection_and_timers():
    with server("""
        let first, ticks=0;
        const timer=setInterval(()=>{ticks++},2);
        const s=Bun.serve({port:0,fetch(req,server){
            if (!first) first=req;
            const cycle={req};
            cycle.self=cycle;
            if (req.url.endsWith("/stop")) {
                clearInterval(timer);
                server.stop();
            }
            return new Response(first.url+" "+(ticks>0));
        }});
        console.log(s.port);
    """) as port:
        for i in range(601):
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
            conn.request("GET", "/stop" if i == 600 else f"/{i}")
            body = conn.getresponse().read()
            assert body.startswith(f"http://127.0.0.1:{port}/0 ".encode()), body
            if i == 600:
                assert body.endswith(b"true"), body
            conn.close()


def check_async_collection(profile=False):
    # Keep the resolver and captured byte view live across multiple collections.
    with server("""
        let keep, resolve, wait, live;
        const s=Bun.serve({port:0,async fetch(req,server){
            const bytes=new Uint8Array(256);
            bytes[0]=42;
            const view=bytes.subarray(0,3);
            const fn=()=>view[0];
            if(!keep){
                keep=fn;
                live=Promise.resolve(42);
                wait=new Promise(r=>{resolve=r}).then(n=>n+1);
            }
            const n=await Promise.resolve(41).then(x=>x+1);
            if(req.url.endsWith("/stop")){
                server.stop();
                resolve(41);
                if(await wait!==42) throw Error("lost reaction");
            }
            if(await live!==42 || n!==42 || fn()!==42 || keep()!==42)
                throw Error("lost live value");
            return new Response("ok");
        }});
        console.log(s.port);
    """, with_pid=True) as (port, pid):
        count = 3000 if profile else 300
        for i in range(count + 1):
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
            conn.request("GET", "/stop" if i == count else f"/{i}")
            assert conn.getresponse().read() == b"ok"
            conn.close()
            if profile and i + 1 in (500, 1500, 3000):
                rss = subprocess.check_output(
                    ["ps", "-p", str(pid), "-o", "rss="], text=True
                )
                print(f"{i + 1} requests, {int(rss) / 1024:.1f} MiB RSS")


def check_partial_request():
    with server("""
        const s=Bun.serve({port:0,async fetch(req,server){
            if(req.method==="POST"){
                const body=await req.text();
                server.stop();
                return new Response(body);
            }
            return new Response("fast");
        }});
        console.log(s.port);
    """) as port:
        # Leave the first POST incomplete until a later GET has finished.
        with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as slow:
            slow.putrequest("POST", "/slow")
            slow.putheader("Content-Length", "6")
            slow.endheaders(b"abc")
            with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as fast:
                fast.request("GET", "/fast")
                assert fast.getresponse().read() == b"fast"
            slow.send(b"def")
            assert slow.getresponse().read() == b"abcdef"


def check_overlapping_requests():
    # A later request opens the gate. A serial server cannot pass this test,
    # regardless of host speed or timer resolution.
    with server("""
        let release, started=0;
        const gate=new Promise(resolve=>{release=resolve});
        const s=Bun.serve({port:0,async fetch(req,server){
            if(req.url.endsWith("/count")) return new Response(String(started));
            if(req.url.endsWith("/collect")){
                const garbage=[];
                for(let i=0;i<2000;i++) garbage.push({i});
                return new Response(String(garbage.length));
            }
            if(req.url.endsWith("/reject")){
                await Bun.sleep(1);
                throw Error("expected test rejection");
            }
            if(req.url.endsWith("/release")){
                server.stop();
                release();
                return new Response("draining");
            }
            const body=await req.text();
            started++;
            await gate;
            await Bun.sleep(5);
            return new Response(body,{headers:{"X-Id":req.headers.get("x-id")}});
        }});
        console.log(s.port);
    """) as port, contextlib.ExitStack() as stack:
        def control(path, status=200):
            with contextlib.closing(http.client.HTTPConnection("127.0.0.1", port, timeout=5)) as conn:
                conn.request("GET", path)
                response = conn.getresponse()
                assert response.status == status, (path, response.status)
                return response.read()

        held = []
        for i in range(16):
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
            stack.callback(conn.close)
            conn.request("POST", f"/hold/{i}", body=f"body-{i}", headers={"X-Id": str(i)})
            held.append(conn)

        deadline = time.monotonic() + 5
        while control("/count") != b"16":
            assert time.monotonic() < deadline, "handlers failed to overlap"
            time.sleep(0.005)
        assert control("/collect") == b"2000"
        control("/reject", 500)
        assert control("/release") == b"draining"
        for i, conn in enumerate(held):
            response = conn.getresponse()
            assert response.status == 200
            assert response.getheader("X-Id") == str(i)
            assert response.read() == f"body-{i}".encode()


def check_fetch_scheduling():
    # Keep the first worker occupied. Only a later fetch can release it.
    # Round-robin dispatch queues that fetch behind the response it unlocks.
    with server("""
        let release;
        const gate=new Promise(resolve=>{release=resolve});
        const s=Bun.serve({port:0,async fetch(req,s){
            if(req.url.endsWith("/slow")) await gate;
            if(req.url.endsWith("/release")) release();
            if(req.url.endsWith("/stop")) s.stop();
            return new Response("ok");
        }});
        console.log(s.port);
    """) as port:
        source = """
            const base="http://127.0.0.1:@PORT/";
            const get=path=>fetch(base+path).then(r=>r.text());
            const slow=get("slow");
            const tasks=[];
            for(let i=0;i<96;i++) tasks.push(get("fast"));
            if((await Promise.all(tasks)).join("")!=="ok".repeat(96)) throw Error("batch");
            if(await get("release")!=="ok" || await slow!=="ok") throw Error("gate");
            await get("stop");
        """.replace("@PORT", str(port))
        subprocess.run([BBUN, "-e", source], check=True, timeout=10)


def check_fetch_replay():
    # Close a reused socket after reading a complete request. A dropped
    # response must never cause the server to receive a second write.
    for method in ("GET", "HEAD", "POST", "PUT"):
        with socket.create_server(("127.0.0.1", 0)) as listener:
            listener.settimeout(6)
            url = f"http://127.0.0.1:{listener.getsockname()[1]}"
            source = """
                const base="@URL";
                await (await fetch(base+"/warm")).text();
                const method="@METHOD";
                const read=method==="GET" || method==="HEAD";
                try {
                    const r=await fetch(base+"/probe",read?{method}:{method,body:"a".repeat(65537)});
                    console.log(r.status,await r.text());
                } catch(e) { console.log(e.name); }
                console.log(await (await fetch(base+"/done")).text());
            """.replace("@URL", url).replace("@METHOD", method)
            with contextlib.ExitStack() as stack:
                child = stack.enter_context(subprocess.Popen(
                    [BBUN, "-e", source], stdout=subprocess.PIPE, text=True))
                stack.callback(child.kill)
                with listener.accept()[0] as conn, conn.makefile("rb") as reader:
                    conn.settimeout(5)
                    assert reader.readline().startswith(b"GET /warm ")
                    http.client.parse_headers(reader)
                    conn.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nok")
                    assert reader.readline().startswith(f"{method} /probe ".encode())
                    headers = http.client.parse_headers(reader)
                    if method in ("POST", "PUT"):
                        assert int(headers["Content-Length"]) == 65537
                        assert reader.read(65537) == b"a" * 65537
                if method in ("GET", "HEAD"):
                    with listener.accept()[0] as retry, retry.makefile("rb") as reader:
                        retry.settimeout(5)
                        assert reader.readline().startswith(f"{method} /probe ".encode())
                        http.client.parse_headers(reader)
                        retry.sendall(b"HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n")
                with listener.accept()[0] as done, done.makefile("rb") as reader:
                    done.settimeout(5)
                    assert reader.readline().startswith(b"GET /done ")
                    http.client.parse_headers(reader)
                    done.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok")
                output, _ = child.communicate(timeout=5)
                expected = "204" if method in ("GET", "HEAD") else "TypeError"
                assert child.returncode == 0 and output.split() == [expected, "ok"], (method, output)


def check_fetch_ownership():
    # Identical local cursor numbers on different workers must never cross
    # streams. Include both DNS paths and abort just one of each adjacent pair.
    with server("""
        const s=Bun.serve({port:0,fetch(req,s){
            const path=new URL(req.url).pathname;
            if(path==="/stop") s.stop();
            return new Response(path);
        }});
        console.log(s.port);
    """) as port:
        source = """
            const base="http://127.0.0.1:@PORT";
            const jobs=[];
            for(let i=0;i<48;i++){
                const ctl=new AbortController();
                const origin=i%3?base:"http://localhost:@PORT";
                const opts=i%4===0?{}:{signal:ctl.signal};
                jobs.push(fetch(origin+"/"+i,opts).then(async response=>{
                    const copy=response.clone();
                    if(i%4===1 || i%4===2){
                        ctl.abort();
                        try {await copy.text()} catch (e) {
                            if(e.name==="AbortError") return;
                            throw e;
                        }
                        throw Error("missing abort");
                    }
                    if(await copy.text()!=="/"+i || await response.text()!=="/"+i)
                        throw Error("misrouted body");
                }));
            }
            await Promise.all(jobs);
            await (await fetch(base+"/stop")).text();
        """.replace("@PORT", str(port))
        subprocess.run([BBUN, "-e", source], check=True, timeout=15)


def check_worker_wakeups():
    # Exercise the job budget and a final completion after the listener closes.
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "ready.txt")
        with open(path, "w", encoding="utf-8") as f:
            f.write("ok")
        source = """
            const file=Bun.file(@FILE);
            const s=Bun.serve({port:0,async fetch(req,s){
                if(req.url.endsWith("/stop")) s.stop();
                if(req.url.endsWith("/batch")){
                    const jobs=[];
                    for(let i=0;i<256;i++) jobs.push(file.text());
                    return new Response((await Promise.all(jobs)).join(""));
                }
                if(req.url.endsWith("/dns")){
                    const records=await Bun.dns.lookup("localhost",{family:4});
                    return new Response(records[0].address);
                }
                return new Response(await file.text());
            }});
            console.log(s.port);
        """.replace("@FILE", json.dumps(path))
        with server(source) as port, contextlib.closing(
            http.client.HTTPConnection("127.0.0.1", port, timeout=5)
        ) as conn:
            for path, expected in [("/batch", b"ok" * 256), ("/file", b"ok"), ("/dns", b"127.0.0.1"), ("/stop", b"ok")]:
                count = 100 if path in ("/file", "/dns") else 1
                samples = []
                for _ in range(count):
                    start = time.perf_counter()
                    conn.request("GET", path)
                    assert conn.getresponse().read() == expected
                    samples.append((time.perf_counter() - start) * 1000)
                if count > 1:
                    print(f"Worker {path} HTTP round trip, median {statistics.median(samples):.3f} ms, "
                          f"p95 {sorted(samples)[94]:.3f} ms")


def profile_outbound():
    for width in (64, 128, 192, 256, 512):
        profile_batch(width)


def profile_cold(width):
    # Independent client and server processes per sample. Report cold dials
    # separately so pooled percentiles cannot conceal connection setup costs.
    samples = sorted(profile_batch(width, cold=True) for _ in range(20))
    print(f"{width} outbound requests, 20 cold batches, median {statistics.median(samples):.1f} ms, "
          f"p95 {samples[18]:.1f} ms, max {samples[-1]:.1f} ms")
    if width == 256 and samples[18] >= 100:
        raise AssertionError("256 cold outbound requests exceeded the 100 ms p95 target")


def save_fetch_trace(log):
    events = [line for line in log.splitlines() if line.startswith("bbun-fetch ")]
    if not events:
        return
    report = Path("build/reports/fetch-trace.txt")
    report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text("\n".join(events[-4096:]) + "\n", encoding="utf-8")
    print(f"Saved {min(4096, len(events))} fetch events to {report}", file=sys.stderr)


def profile_batch(width, cold=False):
    # Separate processes force real HTTP transport. Include dispatch, sockets,
    # body consumption and all completions, excluding client process startup.
    with server("""
        const s=Bun.serve({port:0,async fetch(req,s){
            if(req.url.endsWith("/stop")) s.stop();
            else await Bun.sleep(50);
            return new Response("ok");
        }});
        console.log(s.port);
    """) as port:
        batches = 0 if cold else int(os.environ.get("BBUN_WAIT_BATCHES", "30"))
        if not cold and batches < 1:
            raise ValueError("BBUN_WAIT_BATCHES must be positive")
        source = """
            const base="http://127.0.0.1:@PORT/";
            for(let n=0;n<=@BATCHES;n++){
                const jobs=[];
                const start=Bun.nanoseconds();
                for(let i=0;i<@WIDTH;i++) jobs.push(fetch(base+i).then(r=>r.text()));
                const data=await Promise.all(jobs);
                const elapsed=(Bun.nanoseconds()-start)/1000000;
                if(data.join("")!=="ok".repeat(@WIDTH)) throw Error("outbound response");
                console.log(elapsed);
            }
            await (await fetch(base+"stop")).text();
        """.replace("@WIDTH", str(width)).replace("@PORT", str(port)).replace("@BATCHES", str(batches))
        # Capture the 512-wide run. The worker only emits IDs, phases and
        # durations on exit. Keep routine success logs free of request traces.
        env = os.environ.copy()
        if width == 512 and not cold:
            env.setdefault("BBUN_TRACE_FETCH", "1")
        result = subprocess.run([BBUN, "-e", source], env=env, timeout=15 + batches,
                                text=True, capture_output=True)
        if result.returncode:
            save_fetch_trace(result.stderr)
            print("\n".join(x for x in result.stderr.splitlines() if not x.startswith("bbun-fetch ")),
                  file=sys.stderr)
            result.check_returncode()
        if env.get("BBUN_TRACE_FETCH") == "1" and not cold:
            events = [line.split() for line in result.stderr.splitlines() if line.startswith("bbun-fetch ")]
            assert 0 < len(events) <= 4096
            assert all(len(e) == 4 and e[1].isdigit() and e[3].isdigit() for e in events)
            assert {"queue", "dns", "submit", "connect_headers", "body", "release"} <= {e[2] for e in events}
        output = result.stdout
        first, *samples = map(float, output.splitlines())
        assert len(samples) == batches and all(50 <= n for n in [first, *samples]), output
        if cold:
            return first
        median = statistics.median(samples)
        p95 = sorted(samples)[math.ceil(batches * 0.95) - 1]
        print(f"{width} outbound requests, first {first:.1f} ms, {batches} pooled batches, "
              f"median {median:.1f} ms, p95 {p95:.1f} ms, p99 {sorted(samples)[math.ceil(batches * .99) - 1]:.1f} ms")
        if p95 >= 100:
            save_fetch_trace(result.stderr)
            raise AssertionError(f"{width} outbound requests exceeded the 100 ms p95 target")


def profile_waits():
    with server("""
        const s=Bun.serve({port:0,async fetch(req,server){
            if(req.url.endsWith("/stop")) server.stop();
            await Bun.sleep(50);
            return new Response("ok");
        }});
        console.log(s.port);
    """) as port:
        def request(path):
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
            conn.request("GET", f"/{path}")
            assert conn.getresponse().read() == b"ok"
            conn.close()

        with concurrent.futures.ThreadPoolExecutor(16) as pool:
            for clients in (1, 16):
                samples = []
                batches = int(os.environ.get("BBUN_WAIT_BATCHES", "3")) if clients == 16 else 3
                for _ in range(batches):
                    start = time.monotonic()
                    list(pool.map(request, range(clients)))
                    elapsed = (time.monotonic() - start) * 1000
                    samples.append(elapsed)
                    print(f"{clients} concurrent requests, {elapsed:.1f} ms")
                print(f"Median for {clients} clients, {statistics.median(samples):.1f} ms")
                if batches >= 20:
                    p95 = sorted(samples)[(95 * batches - 1) // 100]
                    print(f"p95 for {clients} clients, {p95:.1f} ms, max {max(samples):.1f} ms")
        request("stop")


def check_https_client(openssl, tmp):
    # Use a different TLS implementation for the server. Only the private
    # root is passed to fetch. The server presents its signed leaf.
    def generate(*args):
        subprocess.run([openssl, *args], cwd=tmp, check=True, stderr=subprocess.PIPE)

    key_args = ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes"]
    generate("req", "-x509", *key_args, "-days", "1", "-subj", "/CN=bbun test root",
             "-addext", "basicConstraints=critical,CA:TRUE",
             "-addext", "keyUsage=critical,keyCertSign,cRLSign",
             "-keyout", "root.key", "-out", "root.pem")
    generate("req", "-new", *key_args, "-subj", "/CN=localhost",
             "-keyout", "leaf.key", "-out", "leaf.csr")
    with open(os.path.join(tmp, "leaf.ext"), "w", encoding="ascii") as ext:
        ext.write("basicConstraints=critical,CA:FALSE\nsubjectAltName=IP:127.0.0.1\n"
                  "keyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\n")
    generate("x509", "-req", "-in", "leaf.csr", "-CA", "root.pem", "-CAkey", "root.key",
             "-set_serial", "2", "-days", "1", "-extfile", "leaf.ext", "-out", "leaf.pem")

    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_3
    ctx.load_cert_chain(os.path.join(tmp, "leaf.pem"), os.path.join(tmp, "leaf.key"))
    received = []

    class Echo(http.server.BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def do_POST(self):
            payload = self.rfile.read(int(self.headers["Content-Length"]))
            received.append((self.connection.version(), self.path, payload))
            self.send_response_only(200)
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(payload)

    with http.server.HTTPServer(("127.0.0.1", 0), Echo) as peer:
        peer.socket = ctx.wrap_socket(peer.socket, server_side=True)
        peer.timeout = 10
        source = """
            const body="0123456789abcdef".repeat(4096)+"done";
            const res=await fetch("https://127.0.0.1:@PORT/echo",{
                method:"POST",body,tls:{ca:Bun.file(@ROOT)},signal:AbortSignal.timeout(5000)
            });
            console.log(res.status,await res.text()===body);
        """.replace("@PORT", str(peer.server_port)).replace("@ROOT", json.dumps(os.path.join(tmp, "root.pem")))
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as worker:
            request = worker.submit(peer.handle_request)
            outcome = subprocess.check_output([BBUN, "-e", source], text=True, timeout=10)
            request.result(timeout=10)
        assert outcome.strip() == "200 true", outcome
        assert received == [("TLSv1.3", "/echo", b"0123456789abcdef" * 4096 + b"done")]
    print("HTTPS client passed TLS 1.3 private CA and 65540-byte POST echo with Python", ssl.OPENSSL_VERSION)


def check_https():
    # macOS ships LibreSSL in /usr/bin. Its generated identity is rejected
    # by the TLS parser. Prefer Homebrew OpenSSL on the macOS runner.
    openssl = shutil.which("openssl")
    if sys.platform == "darwin":
        paths = [f"{prefix}/opt/{name}/bin" for prefix in ("/opt/homebrew", "/usr/local")
                 for name in ("openssl", "openssl@4", "openssl@3")]
        openssl = shutil.which("openssl", path=os.pathsep.join(paths)) or openssl
    if not openssl:
        if os.environ.get("GITHUB_ACTIONS") == "true":
            raise RuntimeError("HTTPS tests require OpenSSL on CI runners")
        print("Skipping HTTPS fixture generation, openssl unavailable")
        return
    with open(shutil.which(BBUN) or BBUN, "rb") as binary:
        digest = hashlib.sha256(binary.read()).hexdigest()
    print("HTTPS CLI SHA-256", digest, "Python", sys.version.split()[0],
          "fixture generator", subprocess.check_output([openssl, "version"], text=True).strip())
    with tempfile.TemporaryDirectory() as tmp:
        check_https_client(openssl, tmp)

        def identity(name, identifiers=True):
            cert = os.path.join(tmp, name + ".pem")
            key = os.path.join(tmp, name + "-key.pem")
            subprocess.run([
                openssl, "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1",
                "-nodes", "-keyout", key, "-out", cert, "-days", "1", "-subj", "/CN=localhost",
                "-addext", "subjectAltName=IP:127.0.0.1", "-addext", "basicConstraints=CA:FALSE",
                # Distinguish both same-subject issuers on AWS-LC, regardless of input order.
                "-addext", "subjectKeyIdentifier=hash", "-addext",
                "authorityKeyIdentifier=keyid:always" if identifiers else "authorityKeyIdentifier=none",
            ], check=True, stderr=subprocess.PIPE)
            return cert, key

        # Two self-issued end entities with identical subjects, no authority
        # key identifiers and different keys. Exercise both possible peers.
        leaves = [identity(name, False) for name in ("first", "second")]
        for (leaf, secret), (other, _) in (leaves, leaves[::-1]):
            with server("""
                let hits=0;
                const s=Bun.serve({port:0,tls:{cert:Bun.file(@LEAF),key:Bun.file(@KEY)},
                    async fetch(req){
                        if(req.url.endsWith("/done")) {s.stop();return new Response(String(hits))}
                        return new Response(++hits+" "+(await req.text()).length)
                    }});
                console.log(s.port);
            """.replace("@LEAF", json.dumps(leaf)).replace("@KEY", json.dumps(secret))) as port:
                script = """
                    const https=require("node:https"),port=@PORT
                    const good=await Bun.file(@LEAF).text(),bad=await Bun.file(@OTHER).text()
                    for(const [host,ca] of [["127.0.0.1",bad],["localhost",[bad,good]],
                        ["127.0.0.1",[bad,good]],["127.0.0.1",[good,bad]],["127.0.0.1",bad]]){
                        try {
                            const res=await fetch("https://"+host+":"+port+"/",{
                                method:"POST",body:"abc",tls:{ca},signal:AbortSignal.timeout(5000)})
                            console.log(await res.text())
                        } catch(e){console.log("rejected")}
                        await new Promise(resolve=>{
                            const req=https.request({host,port,ca,method:"PUT",
                                headers:{"Content-Length":98305}},res=>{
                                let text=""
                                res.on("data",d=>text+=d)
                                res.on("end",()=>console.log(text))
                            })
                            req.on("error",()=>console.log("rejected"))
                            req.on("close",resolve)
                            req.write("a".repeat(98304))
                            req.end("!")
                        })
                    }
                    console.log(await (await fetch("https://127.0.0.1:"+port+"/done",{tls:{ca:good}})).text())
                """.replace("@PORT", str(port)).replace("@LEAF", json.dumps(leaf)).replace(
                    "@OTHER", json.dumps(other))
                result = subprocess.check_output([BBUN, "-e", script], text=True, timeout=25)
                assert result.splitlines() == ["rejected"] * 4 + [
                    "1 3", "2 98305", "3 3", "4 98305"] + ["rejected"] * 2 + ["4"], result

        cert, key = identity("server")
        unrelated, _ = identity("unrelated")
        check_node_upload(cert, key)
        check_https_upload_abort(cert)
        # A local listener must take the same verification path as a remote
        # listener. The generated certificate is outside the system roots.
        local = """
            let called=false;
            const s=Bun.serve({port:0,tls:{cert:Bun.file(@CERT),key:Bun.file(@KEY)},
                fetch(){ called=true;return new Response("trusted") }});
            try {
                for(const url of [s.url,"https://127.0.0.1:"+s.port,"https://localhost:"+s.port+"/"]){
                    try {await fetch(url,{signal:AbortSignal.timeout(5000)})}
                    catch(e) {console.log(e.name,called)}
                }
                console.log(await (await fetch(s.url,{tls:{ca:Bun.file(@CERT)}})).text());
            } finally {s.stop()}
        """.replace("@CERT", json.dumps(cert)).replace("@KEY", json.dumps(key))
        outcome = subprocess.check_output([BBUN, "-e", local], text=True, timeout=10)
        assert outcome.splitlines() == ["TypeError false"] * 3 + ["trusted"], outcome
        ctx = ssl.create_default_context(cafile=cert)
        ctx.set_alpn_protocols(["http/1.1"])
        with server("""
            let release, waiting=false;
            const gate=new Promise(resolve=>{release=resolve});
            const s=Bun.serve({port:0,tls:{cert:Bun.file(@CERT),key:Bun.file(@KEY)},
                async fetch(req,server){
                    if(req.url.endsWith("/ping")) return new Response("pong");
                    if(req.url.endsWith("/release")){
                        if(!waiting) return new Response("early");
                        release();
                        server.stop();
                        return new Response("released");
                    }
                    waiting=true;
                    await gate;
                    return new Response(req.url+" "+await req.text());
                }
            });
            console.log(s.port);
        """.replace("@CERT", json.dumps(cert)).replace("@KEY", json.dumps(key))) as port:
            with socket.create_connection(("127.0.0.1", port), timeout=5) as plain:
                plain.sendall(b"GET / HTTP/1.1\r\nHost: localhost\r\n\r\n")

            # Ported from Bun dab3439b, test/js/web/fetch/fetch.tls.test.ts.
            # A pooled socket opened with a pinned leaf must stay isolated
            # from requests using system roots. Host cannot alter verification.
            probe = """
                const url="https://127.0.0.1:@PORT/ping";
                const pem=await Bun.file(@CERT).text();
                const bytes=new TextEncoder().encode(pem);
                for(const ca of [undefined,pem,undefined,[bytes],undefined]){
                    try {
                        const res=await fetch(url,{tls:{ca},signal:AbortSignal.timeout(5000)});
                        console.log(await res.text());
                    } catch(e) {console.log(e.name)}
                }
                try {
                    const res=await fetch("https://localhost:@PORT/ping",{
                        tls:{ca:pem}, headers:{Host:"127.0.0.1"}, signal:AbortSignal.timeout(5000)
                    });
                    console.log("unexpected",res.status);
                } catch(e) {console.log(e.name)}
            """.replace("@PORT", str(port)).replace("@CERT", json.dumps(cert))
            checked = subprocess.check_output([BBUN, "-e", probe], text=True, timeout=15)
            assert checked.splitlines() == ["TypeError", "pong", "TypeError", "pong",
                                            "TypeError", "TypeError"], checked

            # Node uploads use a distinct TLS stream from fetch. Reuse one
            # Agent slot across failed, verified, and wrong-identity dials.
            uploads = """
                const https=require("node:https")
                const pem=await Bun.file(@CERT).text()
                const agent=new https.Agent({maxSockets:1})
                for(const [host,ca] of [["127.0.0.1",undefined],["127.0.0.1",[pem]],["localhost",pem],["127.0.0.1",undefined]]){
                    await new Promise(resolve=>{
                        const req=https.request({host,ca,agent,port:@PORT,path:"/ping",method:"PUT",
                            headers:{Host:"127.0.0.1","Content-Length":98305}},res=>{
                            let result=""
                            res.on("data",bytes=>result+=bytes)
                            res.on("end",()=>console.log(result))
                        })
                        req.on("error",()=>console.log("rejected"))
                        req.on("close",resolve)
                        req.write("a".repeat(98304))
                        req.end("!")
                    })
                }
                console.log(agent.totalSocketCount)
            """.replace("@PORT", str(port)).replace("@CERT", json.dumps(cert))
            checked = subprocess.check_output([BBUN, "-e", uploads], text=True, timeout=15)
            assert checked.splitlines() == ["rejected", "pong", "rejected", "rejected", "0"], checked
            # Two explicit trust bundles for the same origin and subject.
            # Alternate them on a warm pool, then change the caller's bytes
            # immediately after dispatch to check per-request ownership.
            isolation = """
                const url="https://127.0.0.1:@PORT/ping";
                const trusted=await Bun.file(@CERT).text();
                const other=await Bun.file(@OTHER).text();
                async function ping(ca) {
                    try {
                        const res=await fetch(url,{tls:{ca},signal:AbortSignal.timeout(5000)});
                        return await res.text();
                    } catch(e) {return e.name}
                }
                for(const ca of [trusted,other,[other,trusted],[trusted,other],other]){
                    console.log(await ping(ca));
                }
                const bytes=new TextEncoder().encode(trusted);
                const pending=ping(bytes);
                bytes.fill(0);
                console.log(await pending);
                console.log(await ping(bytes));
                console.log(await ping(trusted));
            """.replace("@PORT", str(port)).replace("@CERT", json.dumps(cert)).replace(
                "@OTHER", json.dumps(unrelated))
            checked = subprocess.check_output([BBUN, "-e", isolation], text=True, timeout=15)
            assert checked.splitlines() == ["pong", "TypeError", "pong", "pong", "TypeError",
                                            "pong", "TypeError", "pong"], checked

            def client():
                return contextlib.closing(http.client.HTTPSConnection(
                    "127.0.0.1", port, timeout=4, context=ctx
                ))

            # Leave the TLS record header incomplete while both valid handshakes run.
            with socket.create_connection(("127.0.0.1", port), timeout=4) as stalled, client() as conn:
                stalled.sendall(b"\x16")
                conn.connect()
                original = conn.sock
                for _ in range(2):
                    conn.request("GET", "/ping")
                    assert conn.sock is original
                    assert conn.getresponse().read() == b"pong"
                # Span several TLS records in both directions.
                body = b"0123456789abcdef" * 6144 + b"done"
                conn.request("POST", "/test", body=body)
                assert conn.sock is original
                assert conn.sock.version() == "TLSv1.3"
                assert conn.sock.selected_alpn_protocol() == "http/1.1"
                deadline = time.monotonic() + 4
                while True:
                    with client() as fast:
                        fast.request("GET", "/release")
                        result = fast.getresponse().read()
                    if result == b"released":
                        break
                    assert result == b"early" and time.monotonic() < deadline, result
                assert conn.getresponse().read() == f"https://127.0.0.1:{port}/test ".encode() + body
    print("HTTPS listener, request trust isolation and concurrent progress passed")


if __name__ == "__main__":
    if os.name == "posix":
        import resource
        soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
        if soft != resource.RLIM_INFINITY and soft < 1088:
            resource.setrlimit(resource.RLIMIT_NOFILE,
                               (1088 if hard == resource.RLIM_INFINITY else min(1088, hard), hard))

    if sys.argv[1:] == ["--stress-512"]:
        for round_number in range(1, 5):
            check_fetch_batch(waves=16)
            print(f"Pool {round_number}/4 passed 16 waves on the same 512 sockets", flush=True)
        os.environ["BBUN_WAIT_BATCHES"] = "100"
        profile_batch(512)
        sys.exit(0)
    if sys.argv[1:] in (["--profile-cold"], ["--profile-cold", "512"]):
        profile_cold(512 if len(sys.argv) > 2 else 256)
        sys.exit(0)
    if sys.argv[1:] == ["--profile-outbound"]:
        profile_outbound()
        sys.exit(0)
    if sys.argv[1:] in (["--profile"], ["--profile-waits"]):
        if sys.argv[1:] == ["--profile"]:
            check_async_collection(profile=True)
        profile_waits()
        sys.exit(0)
    if sys.argv[1:] == ["--https"]:
        check_https()
        sys.exit(0)
    check_partial_request()
    check_overlapping_requests()
    check_collection_and_timers()
    check_async_collection()
    check_https()
    check_stream()
    check_websocket()
    check_node_upload()
    check_fetch_reader()
    check_fetch_reader(fixed=True)
    check_keep_alive()
    check_idle_capacity()
    check_fetch_batch()
    check_stalled_bodies()
    check_truncated_clones()
    check_abandoned_body()
    check_fetch_scheduling()
    check_fetch_replay()
    check_fetch_ownership()
    check_worker_wakeups()
    check_file_overlap()
    check_outbound_overlap()
    check_outbound_overlap(fixed=True)
    check_outbound_overlap(fixed=True, reader=True)
