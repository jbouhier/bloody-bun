# The Factory

[Watch the film](../../public/trailer.mp4) · [English captions](../../public/trailer.vtt)

One minute, 3,600 frames at 1920 × 1080, stereo at 48 kHz. The cast uses the Double dough design from `public/bun.svg`. Frank wears the yellow helmet with a name tag.

## Render

From the site directory, run `bun run film` with Blood 0.0.22, Git, Bash, FFmpeg with libx264, and ffprobe installed. For an offline build, set `BLOOD_SRC` to a local checkout of [Blood aa125881](https://github.com/anomalyco/blood/tree/aa125881d7d57b630ba001fdc11c8612951fd9cb). The build copies the five required packages into a temporary workspace. It updates the site MP4 and media kit GIF after checking the frame count and decoding the full movie.

Use `FACTORY_CARD=1 FACTORY_CRF=16 bun run film` for the Midnight master. The other card numbers are 2 (Paper), 3 (Frank), 4 (Red Stripe) and 5 (Orbit). The card runs from 51.65 to 56.48 seconds. The default CRF of 19 keeps the web export smaller.

## Edit

- `scenes.blood` cuts between shots. Times are seconds from the first frame.
- `cast.blood` draws the mascot, props and particle effects. `plant.blood` builds the corridor, machinery and lighting.
- `production.blood`, `safety.blood` and `management.blood` stage the three acts. The [linear-chain benchmark](https://github.com/notacatco/bloody-bun/blob/v0.6.9/bench/bundle-graphs.ts) and [100-run results](https://github.com/notacatco/bloody-bun/blob/v0.6.9/site/public/bundles.json) supply the 33-file example and 4.98 ms median.
- `main.blood` builds a vector drawing for each frame and rasterizes it with Blood's SVG package. `stock.blood` adds highlight scatter and grain. The paths in `letters.blood` come from the site's Anton and Space Mono fonts, licensed under the included OFL licenses.
- `audio.blood` synthesizes mechanical effects, places individual cues and mixes the stereo track. Sound generated the original narration, orchestral score and industrial effects stored as FLAC. The mix also uses three existing site WAVs.
- Bash coordinates four parallel renders. FFmpeg decodes the audio assets, encodes H.264 and AAC, joins the reels and creates the preview. The optional WebVTT captions live alongside the video.
