# Playground

Open the [playground](https://notacatco.github.io/bloody-bun/play/). Choose an example or enter a single JS or TS
file. Use `console.log` for output. Press Run or ⌘/Ctrl + Enter. Stop
cancels the current run. The meter includes setup and IPC, so use the
[benchmarks](benchmarks.md) for performance comparisons.

Share stores the source and language in the URL fragment. Review links
before running them. Anyone with the link can read the code. A localhost
link only works on the same machine while that server is running.

## Engines

The static site uses QuickJS compiled to WebAssembly in a fresh worker.
It strips TypeScript syntax with Sucrase and supplies a small console and
a JS implementation of Bun.escapeHTML. It supports synchronous scripts
and queued promise jobs. There is no module loader, DOM, network, file
access or package installation in this mode. The VM has a 24 MiB heap
limit. The page terminates the worker after each run.

Run the [bbun CLI](getting-started.md#install-bbun) on Windows, Linux, or macOS. The optional local playground server uses the macOS sandbox on Apple Silicon. From a configured
[development checkout](development.md), run

```sh
bash tools/build.sh
(cd site && bun install --frozen-lockfile && bun run build)
python3 site/play/serve.py
```

Open the printed address. Check for **bbun · local** with the binary
version. Stop the server with Ctrl+C. The local server uses Python 3,
a random loopback port, and a separate sandboxed bbun process per
request. Each script gets its own temporary directory. JIT is disabled.
The process profile allows the input file, binary and macOS runtime
resources. Network and arbitrary file writes are denied. The server
checks the request host, origin, content type and custom header.

This mode is for trusted local development. Keep it off public networks.
The Apple sandbox profile uses private OS behavior and can change across
macOS versions. The server checks native startup before accepting requests
and never falls back to launching an unrestricted process.

Source is limited to 16 KiB. Native runs have a two-second wall clock
limit and a 16 KiB output cap. Browser output is capped at 16K characters.
The browser also applies a 3.5 second deadline including setup.

## Verification

With [Blood Browser installed through mise](development.md#project-commands) and the built site served at http://127.0.0.1:4321/, run these checks from `site/`.

```sh
node tests/verify-play.mjs
node tests/verify-race.mjs
node tests/verify-orbit.mjs
SITE_URL=http://127.0.0.1:PORT/ node tests/verify-play.mjs --native
```

Replace PORT with the native server port. See [browser checks](development.md#media-and-browser-checks) for executable overrides.
