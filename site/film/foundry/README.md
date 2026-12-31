# The Factory

A 40-second wordless version of the factory trailer. Three.js renders 960 frames at 3840 × 2160, 24 fps. Bloodshot assembles three picture reels and the stereo mix into a ProRes HQ master. FFmpeg creates and verifies the UHD and HD review copies.

## Rebuild

Install the site dependencies in `site` and run `bun install --frozen-lockfile` in this directory. Use Bun, a Chromium browser with Metal GPU support, FFmpeg with libx264 and prores_ks, and Bloodshot 0.1.1. Set `CHROME_PATH` to the browser executable and `BLOODSHOT` to the local CLI. Run `bash render.sh`. The default output is the ignored Factory folder. Set `OUTPUT` to choose a separate export folder.

## Edit

- `studio.mjs` builds the Double dough silhouette from the curves in `site/public/bun.svg`. It contains the cast, props, surface textures, lighting and camera effects.
- `Factory.mjs` stages the action in seconds. Frame 390 starts the safety reel. Frame 762 starts the boardroom reel.
- `bun film.mjs Factory 3840 390 762` rerenders frames 390 through 761. Run `bash plate.sh 390 762` to update the corresponding reel.
- `bash audio.sh` rebuilds the stereo mix using the Sound recordings plant.wav and mechanisms.wav, site effects and the timed cues in mix.mjs.
- `timeline.json` holds the Bloodshot edit. Add graphics on a higher track for a copy variant, then run `bash finish.sh` with a fresh output folder. Keep the three picture reels for this workflow.

## Shot list

| Start frame | Action |
| ---: | --- |
| 0 | Frank arrives at the gates |
| 72 | Workers run files down the conveyor |
| 162 | The press bundles 33 files with Frank |
| 285 | Stopwatch |
| 318 | Package installation |
| 390 | Overhead saw |
| 465 | Failed inspection |
| 525 | Emergency stop |
| 564 | The grinder runs on |
| 642 | The safety tally collapses |
| 681 | A company share for Frank |
| 762 | The CEO gets his share |
| 891 | Frank's headlamp goes out |
