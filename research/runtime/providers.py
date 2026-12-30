"""Compare two bbun builds on verified, fresh loopback TLS 1.3 connections."""
import argparse
import csv
import http.server
import json
import os
from pathlib import Path
import ssl
import statistics
import subprocess
import sys
import tempfile
import threading


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.connection.version() != "TLSv1.3":
            self.send_error(400)
            return
        self.send_response(200)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"ok")

    def log_message(self, *_):
        pass


def connection(binary, port, cert, count):
    # Time dispatch through body completion. The process starts before
    # the timer. Each server reply ends its connection.
    script = """
        const ca = Bun.file(@CERT);
        for(let i=0;i<@COUNT;i++){
            const start = Bun.nanoseconds();
            const res = await fetch("https://127.0.0.1:@PORT/", {tls:{ca},keepalive:false});
            if (await res.text() !== "ok") throw Error("unexpected response");
            console.log(Bun.nanoseconds()-start);
        }
    """.replace("@CERT", json.dumps(str(cert))).replace("@PORT", str(port)).replace("@COUNT", str(count))
    out = subprocess.check_output([binary, "-e", script], text=True, timeout=30,
                                  env=dict(os.environ, BBUN_TRACE_FETCH="0"))
    values = list(map(int, out.splitlines()))
    if len(values) != count or min(values) <= 0:
        raise RuntimeError("Missing or invalid TLS timings")
    return statistics.median(values)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("reference", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--pairs", type=int, default=30)
    args = parser.parse_args()
    if args.pairs < 1:
        parser.error("Expected a positive pair count")
    bins = [p.resolve(strict=True) for p in (args.reference, args.candidate)]
    with tempfile.TemporaryDirectory() as directory:
        cert = Path(directory) / "cert.pem"
        key = Path(directory) / "key.pem"
        subprocess.run([
            "openssl", "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1",
            "-nodes", "-keyout", key, "-out", cert, "-days", "1", "-subj", "/CN=localhost",
            "-addext", "subjectAltName=IP:127.0.0.1", "-addext", "basicConstraints=CA:FALSE",
        ], check=True, stderr=subprocess.PIPE)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.minimum_version = ssl.TLSVersion.TLSv1_3
        ctx.load_cert_chain(cert, key)
        writer = csv.writer(sys.stdout, lineterminator="\n")
        writer.writerow(["pair", "first", "reference_ns", "candidate_ns"])
        samples = [[], []]
        with http.server.HTTPServer(("127.0.0.1", 0), Handler) as server:
            server.socket = ctx.wrap_socket(server.socket, server_side=True)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                for i in range(-5, args.pairs):
                    first = i % 2
                    times = [0, 0]
                    for j in (first, 1-first):
                        times[j] = connection(bins[j], server.server_port, cert, 9)
                    if i >= 0:
                        writer.writerow([i + 1, ("reference", "candidate")[first], *times])
                        for series, value in zip(samples, times):
                            series.append(value / 1e6)
            finally:
                server.shutdown()
                thread.join()
        for binary, values in zip(bins, samples):
            print(f"{binary.name} {binary.stat().st_size} bytes, median {statistics.median(values):.3f} ms",
                  file=sys.stderr)


if __name__ == "__main__":
    main()
