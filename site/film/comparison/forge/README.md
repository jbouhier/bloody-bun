# The Factory • 1080p

From the comparison folder, use the original shift.blend and data/set.json produced by the parent render script. Run `bash forge/render.sh` for a fresh export. Set DEVICE=CPU for CPU rendering. Use a fresh output directory for each run.

- patina.js sets up the Cycles materials, hardware, reactive lights, camera shake and helmet bounce.
- detail.js adds overhead hoses, the vent connection and continuous belt travel.
- atmos.js projects steam, dust and sparks from the shot camera. atmos.mjs renders the overlays.
- mix.mjs builds the stereo sound effects.
- finish.sh adds the atmosphere, glow and grade and exports ProRes 422 HQ and H.264.

Factory.blend holds the animated 3D scene. The external effects and sound are added during finishing.
