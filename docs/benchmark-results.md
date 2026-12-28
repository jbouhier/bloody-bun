# Results & methodology

The site starts with your desktop operating system when it can identify it. Choose Windows, Linux, or macOS to save a preference in this browser. Shared platform links open the selected platform. The race, charts and raw downloads use the selected platform.

The [benchmark chart](https://notacatco.github.io/bloody-bun/#bench) compares median times for bbun and Bun. A **2×** result means bbun took half as long as Bun. The bars show elapsed time, so shorter is faster. Each pair uses its own scale.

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
