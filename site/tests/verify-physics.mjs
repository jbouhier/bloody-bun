import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const mod = new WebAssembly.Module(readFileSync(new URL('../public/mascot.wasm', import.meta.url)))
assert.deepEqual(WebAssembly.Module.imports(mod), [])

const smallFrame = 636 * 470
const fullFrame = 636 * 660
const logoState = 327000 + 5 * 56640

function renderer(count, capacity, pointCount = 0) {
  const e = new WebAssembly.Instance(mod).exports
  e.__wasm_call_ctors()
  const ptr = e.blood_alloc((count + 1) * 4, 16)
  const state = e.blood_alloc((capacity + 1) * 8, 16)
  const points = pointCount ? e.blood_alloc(pointCount * 8, 16) : 0
  const s = new Float64Array(e.memory.buffer, state, capacity)
  const pixels = new Uint32Array(e.memory.buffer, ptr, count)
  const path = new Float64Array(e.memory.buffer, points, pointCount)
  const frameEnd = new Uint32Array(e.memory.buffer, ptr + count * 4, 1)
  const stateEnd = new Float64Array(e.memory.buffer, state + capacity * 8, 1)
  frameEnd[0] = stateEnd[0] = 0xface
  s.fill(0)
  return { e, ptr, state, points, s, pixels, path, frameEnd, stateEnd }
}

// Exercise each transition and nearby floating-point values.
const transitions = [
  0, 0.01, 0.08, 0.125, 0.14, 0.17, 0.19, 0.21, 0.34, 0.38, 0.48, 0.55, 0.65, 0.78, 1.02, 1.15,
  1.38, 1.4, 1.5, 1.54, 1.8, 3.6, 7, 8,
]
for (let mode = 7; mode <= 17; mode++) {
  const count = mode < 9 ? smallFrame : fullFrame
  const size = mode === 17 ? logoState : 28000 + (mode >= 13 ? smallFrame : 0)
  const { e, ptr, state, points, path, s, frameEnd, stateEnd } = renderer(count, size, 2)
  if (mode === 17) s.fill(0xffffffff, 28000, 28000 + smallFrame)
  path.set([318, 235])
  function draw(t, hits, reduced = 0) {
    if (mode < 9) e.render(ptr, count, mode, t, hits <= 5 ? t - hits : 0, hits, reduced)
    else if (mode === 17) e.carve(ptr, count, state, size, t, hits, points, 2, 0, reduced)
    else
      e.simulate(
        ptr,
        count,
        state,
        size,
        mode,
        t,
        hits,
        hits % 2 ? -1e7 : 1e7,
        635,
        hits % 2 ? -130 : 185,
        reduced,
      )
    assert.equal(frameEnd[0], 0xface, `frame overrun in mode ${mode} at ${t}`)
    assert.equal(stateEnd[0], 0xface, `state overrun in mode ${mode} at ${t}`)
  }
  for (let hit = 0; hit <= 5; hit++) draw(hit, hit)
  for (const age of transitions) {
    const t = 5 + age
    for (const time of [t - t * Number.EPSILON, t, t + t * Number.EPSILON]) {
      if (time >= 5) draw(time, 5)
    }
  }
  for (let i = 1; i < 12; i++) draw(14 + i / 60, 5 + i, i % 2)
  assert.ok(s.every(Number.isFinite), `nonfinite state in mode ${mode}`)
}

// Reject incomplete frames, state and strokes before modifying either buffer.
{
  const { e, ptr, state, points, s, pixels, path } = renderer(fullFrame, logoState, 8192)
  pixels[0] = 123
  const draw = (length, time = 1) =>
    e.carve(ptr, fullFrame, state, logoState, time, 1, points, length, 0, 0)
  e.render(ptr, smallFrame - 1, 7, 1, 0, 1, 0)
  e.render(ptr, smallFrame, 8, 1, NaN, 1, 0)
  e.knife(ptr, fullFrame - 1)
  e.simulate(ptr, fullFrame - 1, state, 28000, 9, 1, 1, 318, 0, 0, 0)
  e.simulate(ptr, fullFrame, state, 27999, 12, 1, 1, 318, 0, 0, 0)
  e.simulate(ptr, fullFrame, state, 28000 + smallFrame - 1, 13, 1, 1, 318, 0, 0, 0)
  e.simulate(ptr, fullFrame, state, 28000, 9, NaN, 1, 318, 0, 0, 0)
  e.simulate(ptr, fullFrame, state, 28000, 9, 1, 1, 318, Infinity, 0, 0)
  e.carve(ptr, fullFrame, state, logoState - 1, 1, 1, points, 2, 0, 0)
  for (const n of [0, 1, 3]) assert.equal(draw(n), 0)
  draw(2, Infinity)
  path.set([NaN, 45, 32, 10])
  draw(4)
  path.set([-1e308, 0, 1e308, 0])
  draw(4)
  assert.equal(pixels[0], 123)
  assert.ok(s.every((v) => v === 0))

  // Even a finite offscreen tap can overflow an integer particle center.
  path.set([1e30, 0])
  draw(2)
  assert.equal(s[1], 1)
  assert.ok(s.every(Number.isFinite))
  for (const [mode, pixel] of [
    [7, 790],
    [8, 122],
  ]) {
    // A tile just above the viewport must not truncate to y=0.
    e.render(ptr, smallFrame, mode, 1, 0.01, 5, 0)
    assert.equal(pixels[pixel], 0)
    assert.ok(pixels.subarray(0, smallFrame).some(Boolean))
  }
}

// The host replaces the last coordinate pair once the stroke buffer fills.
{
  const { e, ptr, state, points, s, path } = renderer(fullFrame, logoState, 8192)
  path.fill(32)
  path.set([60, 60], 8190)
  e.carve(ptr, fullFrame, state, logoState, 1, 0, points, path.length, 1, 0)
  path.set([634, 470], 8190)
  e.carve(ptr, fullFrame, state, logoState, 2, 1, points, path.length, 0, 0)
  assert.deepEqual([...s.slice(1500, 1502)], [634, 470])
  // Populate all five grids, including the bottom right cell of the last one.
  path.set([634, 470, 638, 470])
  for (let hit = 2; hit <= 5; hit++)
    e.carve(ptr, fullFrame, state, logoState, hit + 1, hit, points, 4, 0, 0)
  assert.equal(s[1], 5)
  assert.equal(s[logoState - 3], 0)
  assert.ok(s.every(Number.isFinite))
}

// A nonzero pixel in the last logo row can round onto the last framebuffer
// row as the mascot respawns. Its 2x2 footprint must stay inside the frame.
{
  const { e, ptr, state, points, s, pixels, path } = renderer(fullFrame, logoState, 2)
  s[28000 + 469 * 636 + 318] = 0xffffffff
  s[28000 + 235 * 636 + 318] = 0xff0000ff
  path.set([318, 235])
  const draw = (time, hits) =>
    e.carve(ptr, fullFrame, state, logoState, time, hits, points, 2, 0, 0)
  for (let hit = 1; hit <= 4; hit++) assert.equal(draw(hit + 2, hit), 0)
  assert.equal(draw(7.03, 5), 1)
  // 8.83 - 7.03 is one floating-point step below the 1.8 second reset.
  assert.equal(draw(8.83, 5), 0)
  assert.equal(pixels[659 * 636 + 318], 0)
  assert.equal(pixels[425 * 636 + 318], 0xff0000ff)
  draw(8.84, 5)
  assert.equal(s[1], 0)
  console.log('Logo respawn passed')
}

for (const mode of [9, 10, 11, 12, 13, 14, 15, 16]) {
  const size = 28000 + (mode >= 13 ? smallFrame : 0)
  const { e, ptr, state, s, pixels } = renderer(fullFrame, size)
  function frame(t, serial, aim = 318, stretch = 0) {
    e.simulate(ptr, fullFrame, state, size, mode, t, serial, aim, 318, stretch, 0)
    return pixels
  }
  frame(0, 0)
  const body = () => pixels.subarray(190 * 636).reduce((n, c) => n + Number(c !== 0), 0)
  const initial = body()
  assert.ok(initial > 160000)
  assert.ok(pixels.subarray(0, 190 * 636).some(Boolean), 'blade visible')
  if (mode === 9) {
    // Chop twice, drag, then release. Check both the peak and the residual
    // displacement: runaway springs can stay finite while destroying the frame.
    for (const fps of [20, 40, 50, 60, 90, 120]) {
      s.fill(0)
      for (let i = 0; i < fps * 4; i++) {
        const t = i / fps
        frame(t, t < 0.2 ? 0 : t < 1 ? 1 : 2, 318, t > 1.2 && t < 1.7 ? 120 : 0)
        for (let b = 100; b < 1372; b += 2) {
          assert.ok(
            Math.abs(s[b]) < (t > 3 ? 0.1 : 170),
            'unstable spring at ' + fps + ' fps, t=' + t,
          )
        }
      }
    }
    s.fill(0)
    for (let i = 1; i <= 15; i++) frame(i / 60, 0, 318, 80)
    assert.ok(s[100 + 318 * 2] > 50, 'drag stretches springs')
  }
  for (let i = 0; i < 80; i++) {
    frame(1 + i / 60, 1, 240)
    if (mode === 12 && i === 30)
      assert.ok(Math.abs(s[1400 + 4 * (30 * 90 + 34)] - 241) > 10, 'particles displaced by blade')
  }
  if (mode === 12) {
    // A duplicate timestamp is a zero-length step, not a reduced-motion request.
    const previous = s.slice()
    frame(s[0], 1, 240)
    assert.ok(s.every((v, i) => v === previous[i]))
    frame(s[0] - 0.5, 2)
    assert.ok(s.every((v, i) => v === previous[i]))
    e.simulate(ptr, fullFrame, state, size, mode, s[0], 1, 240, 0, 0, 1)
    assert.equal(s[1400 + 4 * (30 * 90 + 34)], 241 + 26)
  }
  assert.equal(s[4], 240)
  assert.ok(s[5] > 140, 'blade reaches body')
  if (mode === 10) assert.ok(body() < initial * 0.95, 'volume drops')
  if (mode === 11) assert.ok(s[34] * s[38] < 0, 'pieces rotate apart')
  for (let serial = 2; serial <= 5; serial++) {
    for (let i = 0; i < 32; i++) frame(2 + serial + i / 60, serial)
    assert.ok(s.every(Number.isFinite))
    assert.ok(body() > 25000)
  }
  frame(12, 5)
  assert.equal(s[1], 0)
  if (mode >= 13) assert.equal(s[27999], mode)
  assert.ok(Math.abs(body() - initial) < 2000)
  console.log(mode, 'physics passed')
}
