# The Factory

[Watch the film](../../public/trailer.mp4) · [English captions](../../public/trailer.vtt)

One minute, 3,600 frames at 1920 × 1080, stereo at 48 kHz. The cast uses the halftone mascot design from `public/bun.svg`. Frank wears the yellow helmet with a name tag.

## Render

From the repository root, run `task film` with the [pinned Blood compiler](../../../mise.toml), Git, Bash, FFmpeg with libx264, and ffprobe installed. For an offline build, set `BLOOD_SRC` to a local checkout of [Blood aa125881](https://github.com/anomalyco/blood/tree/aa125881d7d57b630ba001fdc11c8612951fd9cb). The build copies the five required packages into a temporary workspace. Blood renders the master at 3840 × 2160. FFmpeg downsamples to 1080p, encodes four reels and checks all 3,600 frames. The same build creates the poster and both shorter edits.

Use `FACTORY_CARD=1 FACTORY_CRF=16 task film` for the homepage design. The other card numbers are 2 (Paper), 3 (Frank), 4 (Red Stripe) and 5 (Orbit). The card runs from 51.65 to 56.48 seconds. The default CRF of 17 keeps the web export smaller.

## Edit

- `scenes.blood` cuts between shots. Times are seconds from the first frame.
- `cast.blood` draws the mascot, props and particle effects. `plant.blood` builds the corridor, machinery and lighting.
- `production.blood`, `safety.blood` and `management.blood` stage the three acts. The [linear-chain benchmark](https://github.com/notacatco/bloody-bun/blob/v0.6.9/bench/bundle-graphs.ts) and [100-run results](https://github.com/notacatco/bloody-bun/blob/v0.6.9/site/public/bundles.json) supply the 33-file example and 4.98 ms median.
- `main.blood` builds a vector drawing for each frame and rasterizes it with Blood's SVG package. `stock.blood` adds highlight scatter and grain. The paths in `letters.blood` come from the site's Anton and Space Mono fonts, licensed under the included OFL licenses.
- `audio.blood` synthesizes mechanical effects, places individual cues and mixes the stereo track. Sound generated the original narration, orchestral score and industrial effects stored as FLAC. The mix also uses three existing site WAVs.
- Bash coordinates four parallel renders. FFmpeg decodes the audio assets, encodes H.264 and AAC, joins the reels and assembles the 30-second cut. The optional WebVTT captions live alongside the video.

## Media kit

- `portrait.blood` stages a silent 15-second film at 1080 × 1920 using the six beats of Cine Oui’s Factory v1 board. Its timeline starts at frame 3601, after the poster at 3600.
- `cutdowns.sh` encodes the portrait and edits the master at 0–23, 32.9–35.5 and 51.65–56.05 seconds. Update `public/factory-30.vtt` when those cuts change.
- `task media` also runs `site/media.blood`. It uses `cards.blood` for supersampled stills and both eye poses. The repeating screen and radial shading are calculated in Blood from the coordinates of the SVG mark.
- `film/loop/loop.blood` renders the transparent poses, four-second GIF and six-second WebM from the homepage physics. FFmpeg encodes PNG, GIF and VP9 with alpha. Install FFmpeg with libvpx for this step.
