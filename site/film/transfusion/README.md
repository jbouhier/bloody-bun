# The Transfusion

Three seconds, 90 frames, 3840 × 2160. Three.js generates the shot. Bloodshot 0.1.1 assembles the picture and original stereo effects on a 30 fps timeline and exports ProRes. FFmpeg encodes the delivery copies.

The mascot uses the two Bézier curves from the left half of `../../public/bun.svg`, mirrored into a volumetric surface. The expression, blush, eye highlights and bandages are separate geometry. The tube uses a traveling mesh boundary and point light.

## Rebuild on Apple Silicon

Install the site's dependencies first for Playwright. From this directory run the following with a Chromium browser, Node, Bun, Python 3, FFmpeg and Bloodshot installed.

```sh
bun install --frozen-lockfile
export CHROME_PATH="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
node shoot.mjs 3840 0 90
BLOODSHOT=bloodshot bash finish.sh
```

The render arguments are width, first frame, exclusive end frame and optional stride. Use an empty working directory for each resolution or regenerate all frames before export.
