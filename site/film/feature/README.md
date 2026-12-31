# The Factory in Blender

The 40-second master uses 13 Cycles scenes plus a 37-frame end card. Both versions share the first 923 frames. Training has four original voice cues and a two-line card. Wordless retains effects and the score and ends on the mascot.

## Inputs

Use the site dependencies, the foundry folder's locked dependencies, Node, Bun, FFmpeg, Baku 0.7.5, Blender 5.3 and a Metal-capable browser. The approved Factory.blend from ../comparison/forge supplies the materials and scene settings. Copy that file here or build it with the forge instructions. The original studio recordings live in ../factory. The mechanical effects and timing come from ../foundry.

Run `bash rebuild.sh` in a fresh working copy. Allow space for the frame sequences, overlay passes and masters. The script opens a dedicated Baku session and replaces the scene objects in memory. It saves each shot in its own folder.

## Edit

- capture.js adds detail to the original foundry blocking and exports local meshes, transforms, visibility, focus and camera tracks.
- stage.js creates the Blender shots. Use frame 1 as the start of each shot. Lighting and focus vary by setup.
- effects.js and overlays.mjs project atmospheric effects from the camera and draw the end cards with the site mascot and fonts.
- sound.mjs edits the source recordings into two stereo mixes and separate stems.
- grade applies the lens glow, atmosphere and color curve. Regrade selected shots with `bash grade 0 1`. Remove the generated card movies before rebuilding changed card designs.
- export builds both ProRes HQ and H.264 deliverables from graded reels, then verifies duration and decoding. The English narration captions are optional.

## Revised audio

Run `node recut.mjs` after `node sound.mjs` to keep the original narration and score stems and replace the effects. The recut uses isolated clips from the project recordings. It writes cues.json with the source offset, gain target, pan and sync frame of each event. Run `bash export` to include both revised mixes. The first mix remains available by skipping the recut.
