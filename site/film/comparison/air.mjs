// Shared foreground steam and sparks, projected through the shot camera.
const air = document.createElement('canvas')
air.width = 1280
air.height = 720
const ink2 = air.getContext('2d')
let nextSeed = 4279
const rnd = () => (nextSeed = (16807 * nextSeed) % 2147483647) / 2147483647
const flakes = Array.from({ length: 116 }, () => ({
  x: rnd() * 11 - 5.5,
  y: rnd() * 6 - 3,
  z: rnd() * 7 - 3.5,
  size: rnd() ** 2,
  phase: rnd() * 6.28,
}))
const plumes = Array.from({ length: 88 }, (_, i) => ({
  born: 1.27 + i * 0.0125,
  rot: rnd() * 6,
  spin: (rnd() - 0.5) * 4,
  dx: rnd() - 0.5,
  dy: rnd() - 0.5,
  s: 0.35 + 0.82 * rnd(),
}))
const smoke = document.createElement('canvas')
smoke.width = smoke.height = 224
const sc = smoke.getContext('2d'),
  fuzz = sc.createImageData(224, 224)
const lattice = Float32Array.from({ length: 16384 }, () => rnd())
function value(x, y) {
  const X = floor(x),
    Y = floor(y),
    a = ease(x - X),
    b = ease(y - Y),
    k = X + Y * 128
  return (
    (lattice[k] * (1 - a) + lattice[k + 1] * a) * (1 - b) +
    (lattice[k + 128] * (1 - a) + lattice[k + 129] * a) * b
  )
}
for (let i = 0; i < 224 * 224; i++) {
  let x = (i % 224) / 224,
    y = floor(i / 224) / 224,
    f = 0
  for (let j = 0; j < 6; j++) f += (value(x * 3 * 2 ** j, y * 3 * 2 ** j) - 0.45) * 0.62 ** j
  let a = clamp((0.54 + f) * (1 - ease(Math.hypot(x - 0.5, y - 0.5) * 2)))
  fuzz.data.set([202, 234, 247, 255 * a], i * 4)
}
sc.putImageData(fuzz, 0, 0)
function proj(x, y, z) {
  let p = v(x, y, z).project(C)
  return [(1 + p.x) * 640, (1 - p.y) * 360]
}
function radiance(x, y, r, col, alpha) {
  let g = ink2.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, 'black')
  ink2.fillStyle = g
  ink2.globalAlpha = clamp(alpha)
  ink2.fillRect(x - r, y - r, 2 * r, 2 * r)
}
window.atmos = (t) => {
  let ctx = ink2
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, 1280, 720)
  ctx.globalCompositeOperation = 'lighter'
  let lp = lampHead.getWorldPosition(v()),
    [lx, ly] = proj(lp.x, lp.y - 0.21, lp.z)
  radiance(lx, ly, 183, '#ff9d36', 0.26)
  for (let i = 0; i < 19; i++) {
    let k = i / 18
    radiance(lx + lamp.rotation.z * 335 * k, ly + k * 616, 96 + 165 * k, '#ffc780', 0.021 * (1 - k))
  }
  for (let d of flakes) {
    let [x, y] = proj(d.x + sin(t * 0.7 + d.phase) * 0.24, d.y + t * (0.12 + 0.175 * d.size), d.z)
    let r = (0.73 + 2.5 * d.size) * (d.z > 2.2 ? 2.35 : 1)
    radiance(
      x,
      y,
      r,
      d.z > 1 ? '#ffd686' : '#95cad7',
      (0.43 + 0.24 * sin(t * 4 + d.phase)) * (d.z > 2 ? 0.55 : 1),
    )
  }
  for (let d of plumes) {
    let q = t - d.born
    if (q < 0 || q > 1.35) continue
    let u = 1 - exp(-q * 4),
      [x, y] = proj(
        2.698 - u * (1.68 + 0.68 * d.dx) + q * 0.34 * sin(d.rot + 3 * q),
        -0.498 + u * (1.68 + d.dy * 0.83) + q * 0.84,
        0.74 + 0.44 * u * d.dy,
      )
    let r = 48 + d.s * (190 * u + 224 * q)
    ctx.save()
    ctx.globalAlpha = 0.136 * ease(q / 0.046) * (1 - ease((q - 0.17) / 0.99))
    ctx.translate(x, y)
    ctx.rotate(d.rot + d.spin * q)
    ctx.drawImage(smoke, -r * 0.5, -r * 0.5, r, r)
    ctx.restore()
  }
  for (let i = 0; i < 54; i++) {
    let d = flakes[i],
      q = t - 1.27 - i * 0.008
    if (q <= 0 || q > 1.21) continue
    let x = 2.65 - (3.5 + d.x * 0.47) * q,
      y = -0.51 + (4.4 + d.y * 0.75) * q - 5.41 * q * q
    if (y < -1.62) continue
    let [px, py] = proj(x, y, 0.8 + d.z * 0.27 * q)
    radiance(px, py, 4.41 * d.size + 1.66, '#ffa446', 1 - q)
    radiance(px, py, 13, '#ff6907', 0.16 * (1 - q))
  }
  return air.toDataURL('image/png')
}
