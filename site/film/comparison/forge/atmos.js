// Shared foreground steam and sparks, projected through the shot camera.
const air = document.createElement('canvas')
air.width = 1920
air.height = 1080
const ink2 = air.getContext('2d')
let nextSeed = 4279
const rnd = () => (nextSeed = (16807 * nextSeed) % 2147483647) / 2147483647
const flakes = Array.from({ length: 265 }, () => ({
  x: rnd() * 11 - 5.5,
  y: rnd() * 6 - 3,
  z: rnd() * 7 - 3.5,
  size: rnd() ** 2,
  phase: rnd() * 6.28,
}))
const plumes = Array.from({ length: 123 }, (_, i) => ({
  born: 1.27 + i * 0.0086,
  rot: rnd() * 6,
  spin: (rnd() - 0.5) * 4,
  dx: rnd() - 0.5,
  dy: rnd() - 0.5,
  s: 0.35 + 0.82 * rnd(),
}))
const smoke = document.createElement('canvas')
smoke.width = smoke.height = 320
const sc = smoke.getContext('2d'),
  fuzz = sc.createImageData(320, 320)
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
for (let i = 0; i < 320 * 320; i++) {
  let x = (i % 320) / 320,
    y = floor(i / 320) / 320,
    f = 0
  for (let j = 0; j < 6; j++) f += (value(x * 3 * 2 ** j, y * 3 * 2 ** j) - 0.45) * 0.62 ** j
  let a = clamp((0.54 + f) * (1 - ease(Math.hypot(x - 0.5, y - 0.5) * 2)))
  fuzz.data.set([193, 219, 226, 255 * a], i * 4)
}
sc.putImageData(fuzz, 0, 0)
ink2.scale(1.5, 1.5)
const sparks = Array.from({ length: 81 }, (_, i) => ({
  birth: 1.275 + 0.56 * rnd() ** 2,
  vx: -0.54 - 3.8 * rnd(),
  vy: 1.46 + 4.57 * rnd(),
  vz: 1.2 * rnd(),
  rad: 0.46 + 1.32 * rnd(),
  life: 0.21 + 0.68 * rnd(),
}))
let c
function proj(x, y, z) {
  let [px, py, pz, qx, qy, qz, qw] = c.cam
  x -= px
  y -= py
  z -= pz
  const a = 2 * (qz * y - qy * z),
    b = 2 * (qx * z - qz * x),
    d = 2 * (qy * x - qx * y)
  let k = -1623.78 / (z + qw * d + qy * a - qx * b)
  return [640 + (x + qw * a + qz * b - qy * d) * k, 360 - (y + qw * b + qx * d - qz * a) * k]
}
function glow(x, y, r, col, opacity) {
  if (x < -r || x > 1280 + r || y < -r || y > 720 + r) return
  let g = ink2.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, 'black')
  ink2.globalAlpha = clamp(opacity)
  ink2.fillStyle = g
  ink2.fillRect(x - r, y - r, 2 * r, 2 * r)
}
window.draw = (frame, i) => {
  c = frame
  const t = i / 24,
    ctx = ink2
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, 1280, 720)
  ctx.globalCompositeOperation = 'lighter'
  let [x, y, z] = frame.lamp,
    [lx, ly] = proj(x, y + 0.15, z)
  glow(lx, ly, 178, '#ff952f', 0.247)
  glow(lx, ly, 74, '#ffbc57', 0.293)
  for (let j = 0; j < 33; j++) {
    let k = j / 32
    glow(lx + x * 205 * k, ly + k * 644, 79 + 178 * k, '#ffa959', 0.017 * (1 - k))
  }
  for (let d of flakes) {
    let [a, b] = proj(d.x + sin(t * 0.7 + d.phase) * 0.24, d.y + t * (0.12 + 0.175 * d.size), d.z)
    let r = (0.55 + 1.92 * d.size) * (d.z > 2.1 ? 3.61 : 1)
    let u = Math.exp(-(((a - lx - (b - ly) * x * 0.32) / 203) ** 2))
    glow(
      a,
      b,
      r,
      d.z > 0 ? '#ffca85' : '#9ad5ed',
      (0.37 + 0.23 * sin(t * 4 + d.phase)) * (d.z > 2 ? 0.41 : 1) * (0.54 + u),
    )
  }
  for (let d of plumes) {
    let q = t - d.born
    if (q < 0 || q > 1.42) continue
    let u = 1 - exp(-q * 4.9),
      [a, b] = proj(
        2.688 - u * (1.48 + 0.81 * d.dx) + q * 0.43 * sin(d.rot + 4 * q),
        -0.489 + u * (1.52 + d.dy * 0.74) + q * 0.89,
        0.74 + 0.44 * u * d.dy,
      )
    let r = 36 + d.s * (148 * u + 215 * q)
    ctx.save()
    ctx.globalAlpha = 0.095 * ease(q / 0.049) * (1 - ease((q - 0.077) / 1.1))
    ctx.translate(a, b)
    ctx.rotate(d.rot + d.spin * q * 1.5)
    ctx.drawImage(smoke, -r * 0.5, -r * 0.5, r, r)
    ctx.restore()
  }
  for (let j = 0; j < 52; j++) {
    let u = j / 52,
      q = t - 1.263 - 0.22 * u
    if (q < 0 || q > 1.26) continue
    let [a, b] = proj(
      2.692 - u * (0.89 + 0.115 * sin(29 * q)),
      -0.491 + u * (1.13 + 0.14 * cos(q * 24)),
      0.731,
    )
    let r = 34 + u * (107 + 54 * sin(22 * q))
    ctx.save()
    ctx.globalAlpha = 0.154 * ease(q / 0.051) * (1 - ease((q - 0.73) / 0.53)) * (1 - u) ** 0.78
    ctx.translate(a, b)
    ctx.rotate(7 * q + u * 9)
    ctx.drawImage(smoke, -r * 0.5, -r * 0.5, r, r)
    ctx.restore()
  }
  for (let s of sparks) {
    let q = t - s.birth
    if (q <= 0 || q > s.life) continue
    function fly(dt) {
      return proj(2.672 + s.vx * dt, -0.492 + s.vy * dt - 6.12 * dt * dt, 0.73 + s.vz * dt)
    }
    let [a, b] = fly(q),
      [h, k] = fly(q - 0.012),
      w = 1 - (q / s.life) ** 2
    glow(a, b, 9 * s.rad, '#ff5a0b', 0.28 * w)
    ctx.strokeStyle = '#ffab39'
    ctx.globalAlpha = w
    ctx.lineWidth = s.rad
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(a, b)
    ctx.lineTo(h, k)
    ctx.stroke()
    glow(a, b, 1.82 * s.rad, '#fff6b7', w)
  }
  let [a, b] = proj(2.68, -0.5, 0.74)
  glow(a, b, 133, '#ff7e19', 0.51 * exp(-(((t - 1.34) / 0.085) ** 2)))
  return air.toDataURL()
}
