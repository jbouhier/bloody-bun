# Blood hero mascots

The site serves the compiled module from `public/mascot.wasm`. From the site
directory, run `bun run mascot` after editing the renderer. Use Blood 0.0.22
with `wasm-ld` on PATH or set `BLOOD_WASM_LD` to its absolute path.

The host supplies time, hit count, motion preference, and a 636 × 470 RGBA
buffer. Blood draws the mascot and its particles procedurally. The cleaver,
sound, and background are shared with the original hero.

Run `SITE_URL=http://127.0.0.1:4322/ node tests/verify-wasm-mascot.mjs`
from the site directory against a running preview.

## Simulations 9 through 12

The `simulate` export draws both the blade and the body into a 636 × 660
frame. The extra 190 rows accommodate the raised cleaver. A second buffer of
28,000 doubles stores simulation state between calls. The host provides the
clock, input serial, local click and drag coordinates, and motion preference.
The surrounding poster and sound effects stay shared with the site.

* 9 uses coupled vertical springs, with independent motion across cuts.
* 10 reduces the height of the body with each incision and emits two jets.
* 11 integrates each slice's height and angle against a fixed block.
* 12 uses a particle lattice with local attraction, repulsion and a return
  force toward the original shape.

Run `node tests/verify-physics.mjs` for deterministic WASM checks and
`SITE_URL=http://127.0.0.1:4322/ node tests/verify-simulation.mjs` for
desktop and mobile browser checks.

## Flesh textures 13 through 16

Each uses the soft body from #9. Blood generates a 636 × 470 material map
once per instance in the tail of the state buffer (one extra double per
pixel). The simulation reads it in undeformed coordinates, then shades
the incision and applies the spring displacements. Resets preserve the map.

13 uses muscle fibers, 14 uses fat marbling, 15 uses glossy cellular beads,
and 16 uses a translucent-looking vascular membrane. Run the browser checks
with `MIN_BUN=13` to test just these four.

## Logo and cleaver (17)

The host rasterizes `public/bun.svg` into the material map at state offset 28,000. The `knife` export draws the cleaver cursor with its hotspot on the blade tip.
The `carve` export takes the pointer path in local coordinates. Dragging
opens a cut as the pointer moves. Each stroke has a 4 px distance grid
after the logo texture buffer. Taps propagate outward from the contact
point. On the fifth cut the pieces fall away, a ghost rises and Bun pops back up. Partial sequences reset
after eight seconds. Run `node tests/verify-carve.mjs` with the preview URL above.
