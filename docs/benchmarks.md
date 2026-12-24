# Reproduce the benchmark

From the repository root with Blood 0.0.22 and Bun installed, run

```sh
(cd native && bun install --ignore-scripts --frozen-lockfile)
blood build -o bun-blood
bun bench/run.ts
cd site
bun install --frozen-lockfile
bun run build
bun run preview
```

Open the URL printed by Astro. Use Node 22.23.4 or newer for the site. Run `bun run dev` to edit it.

[Runner](../bench/run.ts) · [Raw milliseconds and input scripts](../site/public/results.json)

The harness spawns a fresh process per sample. Six cases pass JavaScript through `-e`. The ESM and TypeScript cases pass the same entry file to each CLI, including dependency resolution, disk reads and transpilation. Each pair alternates which runtime starts first. We discard five warmups per runtime per case and retain all 100 measured pairs. A nonzero exit, empty result or stdout mismatch stops the run.

Wall time covers process launch through exit and output capture. Median averages sorted samples 50 and 51. P95 uses sample 95. Mean includes every observation. The chart rescales to the largest value for each statistic.

These results describe one machine under normal desktop load. OS caches can be warm. Bun ships a larger runtime and its own JavaScriptCore build. The experiment measures short CLI jobs. It cannot isolate language performance or predict server throughput.

## Media and browser checks

Run `bun run media` inside site before rebuilding to update the trailer and cards. This requires FFmpeg with libx264 and Brave on macOS. Set CHROME_PATH for another Chromium executable. With the preview running at http://127.0.0.1:4321, run `node verify.mjs` inside site to check both viewport sizes, chart controls, script disclosure and playback.
