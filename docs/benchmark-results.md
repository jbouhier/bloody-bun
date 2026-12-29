# Results & methodology

The site starts with your desktop operating system when it can identify it. Choose Windows, Linux, or macOS to save a preference in this browser. Shared platform links open the selected platform. The race, charts and raw downloads use the selected platform.

The [benchmark chart](https://notacatco.github.io/bloody-bun/#bench) compares median times for bbun and Bun. A **2×** result means bbun took half as long as Bun. The bars show elapsed time, so shorter is faster. Each pair uses its own scale.

## Outbound HTTP

In the [0.8.0 native run](https://github.com/notacatco/bloody-bun/actions/runs/52597022804), 64 concurrent fetches completed in **52.9 ms p95 on Linux x64**, **64.6 ms on macOS ARM64** and **54.3 ms on Windows x64**. Each upstream request waited 50 ms in a separate loopback process. The timer includes dispatch through the last body read. The first batch is reported separately, followed by 30 pooled batches.

The [0.9.0 release build](https://github.com/notacatco/bloody-bun/commit/3aa118f) used the same setup. Version 0.9.0 required p95 under 100 ms at 64 and 128 requests. The development suite applies the same gate at 192 and 256 requests.

| Outbound batch | [Linux x64](https://github.com/notacatco/bloody-bun/actions/runs/52606919978/job/162786916336) | [Windows x64](https://github.com/notacatco/bloody-bun/actions/runs/52606920687/job/162786908990) | macOS ARM64, local |
| --- | ---: | ---: | ---: |
| 64 requests, p95 | 53.1 ms | 53.3 ms | 52.8 ms |
| 128 requests, p95 | 53.8 ms | 54.6 ms | 58.6 ms |
| 192 requests, p95 | 58.3 ms | 63.9 ms | 57.1 ms |

Linux and Windows ran on hosted runners. The local Mac also completed one million requests across two origins with 100,000 expected timeouts. From 200,000 to one million requests, the client held 95 open descriptors and RSS moved from 24.3 to 24.4 MiB. See the [test commands](development.md). Public DNS, remote latency and TLS handshakes change the result.

## Results by workload

| Suite | What the timer measures |
| --- | --- |
| [Runtime](https://notacatco.github.io/bloody-bun/results/#bench) | Starting the CLI, running the script and exiting. |
| [Packages](https://notacatco.github.io/bloody-bun/results/#package-bench) | Package operations against a local registry. |
| [Build](https://notacatco.github.io/bloody-bun/results/#bundle-bench) | Bundling a dependency graph into one file. |
| [Imports](https://notacatco.github.io/bloody-bun/results/#module-bench) | Loading a module again after the first import. |
| [HTML](https://notacatco.github.io/bloody-bun/results/#escape-bench) | Escaping a string repeatedly in an isolated process. |

## How to read the numbers

The harness alternates which CLI runs first, discards five warmup pairs and keeps 100 measured pairs per case. Each multiplier uses the unrounded medians. The runtime and package tables also show the mean, the 95th percentile and individual samples.

For a short command, start with the runtime results. For work inside a running process, check the [JSON phases](https://notacatco.github.io/bloody-bun/results/#json-phases) or [HTML and import timings](html-imports.md).

[Reproduce the benchmarks](benchmarks.md) to compare results on your machine.
