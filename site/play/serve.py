"""Local-only macOS playground. Run after building bbun and the Astro site."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from mimetypes import guess_type
from pathlib import Path
import resource
import select
import time
import subprocess
import tempfile
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
DIST = HERE.parents[1] / "build" / "site"
BIN = HERE.parents[1] / "build" / "bin" / "bbun"
MAX_SOURCE = 16384
MAX_OUTPUT = 16384


def limits():
    resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
    resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_OUTPUT, MAX_OUTPUT))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def run(source, lang, connection=None):
    with tempfile.TemporaryDirectory() as root, tempfile.TemporaryFile() as output:
        path = Path(root).resolve() / ("main." + lang)
        path.write_text(source, encoding="utf-8")
        with subprocess.Popen(
            ["/usr/bin/sandbox-exec", "-D", f"BIN={BIN}", "-D", f"FILE={path}",
             "-f", str(HERE / "native.sb"), str(BIN), str(path)],
            cwd=root, stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT,
            env={"JSC_useJIT": "false", "JSC_gcMaxHeapSize": "67108864"},
            preexec_fn=limits,
        ) as child:
            deadline = time.monotonic() + 2
            while child.poll() is None:
                if connection is not None and select.select([connection], [], [], 0)[0]:
                    child.kill()
                    return None
                if time.monotonic() >= deadline:
                    child.kill()
                    return {"error": "Stopped after 2 seconds."}
                try:
                    child.wait(timeout=0.04)
                except subprocess.TimeoutExpired:
                    continue
        output.seek(0)
        text = output.read(MAX_OUTPUT)
        if len(text) == MAX_OUTPUT:
            return {"error": "Output exceeded 16 KiB."}
        return {"error" if child.returncode else "output":
                text.decode("utf-8", "replace").replace(str(path), path.name) or ("Execution stopped." if child.returncode else "")}


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(4)

    def respond(self, data, mime="application/json"):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != host:
            return self.send_error(403)
        route = urlsplit(self.path).path
        if route == "/play/engine.json":
            return self.respond({"engine": "bbun", "version": version})
        path = (DIST / route.lstrip("/")).resolve()
        if path.is_dir():
            path = (path / "index.html").resolve()
        if DIST not in path.parents or not path.is_file():
            return self.send_error(404)
        self.respond(path.read_bytes(), guess_type(path)[0] or "application/octet-stream")

    def do_POST(self):
        if (self.path != "/play/run" or self.headers.get("Host") != host or
                self.headers.get("Origin") != "http://" + host or
                self.headers.get("Content-Type") != "application/json" or
                self.headers.get("X-Bbun-Play") != "1"):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 100000:
                return self.send_error(413)
            data = json.loads(self.rfile.read(size))
            source, lang = data["source"], data["lang"]
            if lang not in ("js", "ts") or not isinstance(source, str) or len(source.encode()) > MAX_SOURCE:
                return self.send_error(400)
        except (ValueError, TypeError, KeyError):
            return self.send_error(400)
        result = run(source, lang, self.connection)
        if result is not None:
            self.respond(result)


if __name__ == "__main__":
    if not BIN.exists() or not (DIST / "play/index.html").exists():
        raise SystemExit("Build bbun and build/site first.")
    version = run("console.log(Bun.version)", "js").get("output", "").strip()
    if not version or not version.replace(".", "").isdigit():
        raise SystemExit("Native sandbox unavailable. Check the local build and macOS profile.")
    server = HTTPServer(("127.0.0.1", 0), Handler)
    host = "127.0.0.1:" + str(server.server_port)
    print(f"http://{host}/play/", flush=True)
    server.serve_forever()
