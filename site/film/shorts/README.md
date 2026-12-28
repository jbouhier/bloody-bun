# The Transfusion and The Squeeze

Two 20-second, 3840 × 2160 shorts at 24 fps. Each has 480 frames, 48 kHz stereo sound, and no text or dialogue.

Run `bun install --frozen-lockfile` in both `site` and this folder, then run `bash render.sh` here. Use Node.js, a Chromium browser with GPU access, FFmpeg with libx264 and prores_ks, and Bloodshot 0.1.1. Set `CHROME_PATH` for your browser and `BLOODSHOT` for the executable. The original renders used Brave and Metal on an M3 Pro.

- `studio.mjs` builds the mascot from the Double dough silhouette in `site/public/bun.svg`, sets up the materials, light cards, camera and post effects.
- `film.mjs` loads the shared scene and the selected film. Each shot uses time in seconds. Render a range with `node film.mjs Squeeze 3840 360 480`. The end frame is exclusive.
- `mix.mjs` edits two Sound recordings, `theater.wav` and `press.wav`, and layers generated effects at the action cues. The outputs are 48 kHz stereo WAVs.
- `encode.sh` creates a ProRes picture sequence in a MOV container. Bloodshot combines the picture and sound using `timeline.json`. `master.sh` exports ProRes HQ and H.264.

The 3-second proof of concept is in the sibling transfusion folder.
