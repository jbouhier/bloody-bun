# Blood hero mascots

The site serves the compiled module from `public/mascot.wasm`. From the repository
root, run `task site:mascot` after editing the renderer. Use Blood 0.0.22
with `wasm-ld` on PATH or set `BLOOD_WASM_LD` to its absolute path.

The host passes elapsed seconds, hit count and motion preference. Frame
sizes are in RGBA pixels. State and stroke lengths count doubles. Allocate
zeroed state for each instance and keep timestamps finite and nondecreasing.
The exports leave the current frame untouched on undersized buffers.

| Export | Frame | State |
| --- | --- | --- |
| `render` (7–8) | 636 × 470 | None |
| `simulate` (9–12) | 636 × 660 | 28,000 |
| `simulate` (13–16) | 636 × 660 | 326,920 |
| `knife` | 636 × 660 | None |
| `carve` (17) | 636 × 660 | 909,120 (610,200 without blinking) |

Run `task site:test -- physics` for the bounds, timing and
physics regressions. The browser tests use Playwright's clock to keep frame
timing independent of screenshot latency.

Run `SITE_URL=http://127.0.0.1:4322/ task site:test -- wasm-mascot`
from the repository root against a running preview.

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

Run `SITE_URL=http://127.0.0.1:4322/ task site:test -- simulation` for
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

The host rasterizes `public/bun.svg` into the material map at state offset 28,000. A second copy at offset 610,200 compresses the eyes in local SVG coordinates for the blink. Both poses pass through the same cut deformation. The browser draws the 64 px Butcher cursor and pivots it around its tip at (4, 44) on click. The `knife` export remains available for older hosts.
The `carve` export takes 1 to 4,096 local coordinate pairs. At capacity,
the host updates the last pair and the renderer continues from the previous tip. Dragging
opens a cut as the pointer moves. Each stroke has a 4 px distance grid
after the logo texture buffer. Taps propagate outward from the contact
point. On the fifth cut the pieces fall away, a ghost rises and Bun pops back up. Partial sequences reset
after eight seconds. Run `task site:test -- carve` with the preview URL above.
