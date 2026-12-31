# The Factory • 4-second lighting study

One 96-frame performance at 24 fps, rendered at 1280 × 720. Open exports/review.html next to comparison.mp4. Switch engines with 1, 2 or 3. Left and right step one frame. Space toggles playback. The three views use the same video clock and stereo mix.

| Key | Engine | Treatment |
| --- | --- | --- |
| 1 | Baku 0.7.5 and Blender 5.3 Cycles | CPU, 6 samples, denoising, AgX, subsurface scattering, lens blur and motion blur |
| 2 | Bloodshot | Metal path tracing, 12 samples, OIDN, weathered surfaces |
| 3 | Three.js 0.188 | WebGL, custom lighting and focus shaders |

The cameras, geometry, transforms and shot timing come from Shot.mjs. The light rigs and material models are specific to each engine. This comparison is for art direction. Steam, sparks and dust are a shared screen composite from air.mjs. The mix uses the factory effects in ../foundry and the site pop effect.

## Rebuild on Apple silicon

Install the site dependencies, Bun, FFmpeg with libx264, Baku with Blender and a Metal-capable Chromium browser. Set CHROME_PATH if using a browser other than Brave. Use a dedicated Bloodshot checkout because render.sh installs the scene in its examples directory. From this folder run

```sh
bun install --frozen-lockfile
git clone https://github.com/anomalyco/bloodshot.git bs
git -C bs checkout 7dc376c79c2a84ebd06817dd5975b9b2ba981ca4
(cd bs && ./scripts/bloodshot setup)
bash render.sh
bash verify.sh
```

The Baku session is disposable. stage.js clears the session scene before importing the mesh buffers. The script saves shift.blend before rendering. To change the edit or compression with all frame sequences present, run bash export.sh and bash verify.sh.
