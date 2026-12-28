import {
  abs,
  bag,
  box,
  clamp,
  cos,
  curve,
  drop,
  ease,
  ecg,
  exp,
  face,
  finish,
  flow,
  group,
  head,
  ivory,
  lamp,
  light,
  lit,
  look,
  mesh,
  PI,
  peak,
  pulse,
  rand,
  scene,
  shadow,
  sin,
  skin,
  start,
  steel,
  T,
  tubes,
  v,
  white,
} from './studio.mjs'

const room = scene.children.filter((o) => !o.isLight && o !== head)
const ceiling = group(scene)
mesh(ceiling, new T.PlaneGeometry(32, 20), lit(0x73dcff, 2), 0, 0, -6)
for (let i = -5; i <= 5; i++)
  for (let j = -3; j <= 3; j++) {
    if (abs(i) <= 1 && abs(j) <= 1) continue
    box(ceiling, steel, 1.3 * i, 1.3 * j, 0, 1.29, 1.29, 0.22, 0.045)
    if (abs(i) === 2) box(ceiling, white, 1.3 * i, 1.3 * j, 0.16, 0.24, 1.22, 0.06)
  }
const debris = []
for (let i = 0; i < 140; i++) {
  const a = rand() * PI * 2,
    d = rand(),
    r = 0.025 + 0.15 * rand()
  const o = mesh(ceiling, new T.OctahedronGeometry(r), i % 3 ? steel : ivory)
  o.scale.set(1.5, 0.47, 0.85)
  debris.push({ o, a, d, r })
}
const panels = []
for (let i = -1; i <= 1; i++)
  for (let j = -1; j <= 1; j++) {
    const o = box(ceiling, steel, i * 1.3, j * 1.3, -0.18, 1.29, 1.29, 0.22)
    panels.push({ o, i, j })
  }
const leaves = []
for (let i = 0; i < 90; i++) {
  const o = box(scene, i % 4 ? steel : ivory, 0, 0, 0, 0.09, 0.057, 0.018, 0.004)
  leaves.push({ o, x: rand() * 7 - 3, y: rand() * 6, z: rand() * 4 - 2, k: rand() })
}
const leds = lamp.children.filter((o) => o.material === white)
const flashes = light(0x95faff, 0, 0, 3, 1)
const led = lit(0xd1ffff)
for (const o of leds) o.material = led
const beats = [10.31, 11.58, 12.58, 13.35, 13.94, 14.43, 14.82, 15.12, 15.37, 19.12]
window.frame = (t) => {
  const flight = t - 15.62,
    exit = t >= 16 && t < 17.83
  for (const o of room) o.visible = !exit
  ceiling.visible = exit
  shadow.visible = t < 15.85
  head.visible = t < 17.22
  const u = ease((t - 6.48) / 3.52),
    awake = ease((t - 10.28) / 0.33),
    b = beats.reduce((acc, p) => acc + peak(t - p, 0.083) + 0.45 * peak(t - p - 0.164, 0.062), 0)
  const flick =
    t < 0.46 ? 0.025 : t < 0.56 ? 1 : t < 0.7 ? 0.09 : t < 0.79 ? 0.6 : t < 0.87 ? 0.12 : 1
  led.color.set(0xbfffff).multiplyScalar(4 * flick)
  flashes.intensity = peak(flight - 0.2, 0.11) * 58 + peak(t - 16.3, 0.12) * 35
  flow.geometry.setDrawRange(0, Math.floor(250 * u) * 32 * 6)
  const drip = t < 6.5 ? clamp((t - 5.1) / 1.38) : ((t - 6.5) * 2.4) % 1
  drop.position.y = -1.154 - 0.266 * drip * drip
  drop.scale.set(0.045 + 0.017 * drip, 0.031 + 0.066 * drip, 0.045)
  skin.color.set(0x805865).lerp(new T.Color(0xed0019), ease((t - 9.87) / 0.72))
  face(
    awake *
      (1 - peak(t - 11.93, 0.078) - peak(t - 13.95, 0.067)) *
      (1 - ease((t - 15.24) / 0.23) + ease(flight / 0.08)),
    awake,
  )
  const wind = ease((t - 14.82) / 0.76) * (1 - ease(flight / 0.1)),
    lift = Math.max(0, flight) ** 2
  head.scale.set(
    1 + b * 0.045 + wind * 0.2,
    1 + awake * 0.05 + b * 0.11 - wind * 0.34 + 0.36 * ease(flight / 0.14),
    1 + b * 0.11,
  )
  head.position.set(
    0.54 + 0.026 * sin(54 * t) * wind,
    -0.18 + awake * 0.11 + b * 0.047 - wind * 0.34 + 31 * lift,
    0,
  )
  head.rotation.set(
    -0.1 * awake,
    0.11 * sin(t * 3) * awake,
    0.06 - 0.08 * awake + 0.02 * sin(t * 4),
  )
  pulse.position.copy(curve.getPointAt(u))
  pulse.position.z += 0.17
  pulse.intensity = 2.25 * b + u * 1.96 * (1 - awake)
  const swing = Math.max(flight, 0)
  tubes.rotation.z =
    -0.61 * ease(swing / 0.48) + 0.19 * sin(8 * swing) * exp(-swing * 0.63) * ease(swing / 0.23)
  tubes.position.copy(start).sub(start.clone().applyEuler(tubes.rotation))
  if (flight > 0) pulse.intensity = 0
  for (let i = 0; i < 190; i++) {
    let y = 0
    for (const p of beats) {
      const x = (t - p) * 1.47 + 0.17 - i / 190
      y +=
        0.385 * peak(x, 0.019) -
        0.136 * peak(x + 0.03, 0.018) -
        0.18 * peak(x - 0.033, 0.013) +
        0.08 * peak(x - 0.112, 0.032)
    }
    const o = ecg.children[i],
      last = i ? ecg.children[i - 1].userData.y : y
    o.userData.y = y
    o.scale.y = 1 + abs(y - last) * 49
    o.position.y = (y + last) * 0.5
  }
  for (const { o, x, y, z, k } of leaves) {
    o.visible = t >= 17.83
    const f = t - 17.83
    o.position.set(x + 0.32 * sin(f * 3 + y), 2.8 + y - f * (3 + k), z)
    o.rotation.set(f * 4, k + f * 6, y + f)
  }
  if (t < 1.85) {
    const p = t / 1.85
    look(-0.9 + p * 1.3, 1.1, -0.04 + p * 1.36, 0.7, 3.15, -2.7, 3.35 - 0.22 * p, 0.24 - 0.2 * p)
  } else if (t < 5) {
    const p = (t - 1.85) / 3.15
    look(
      2.5 - 3.2 * p,
      1.26 - 0.9 * p,
      10.9 - 1.82 * p,
      0.12 - 0.25 * p,
      0,
      0,
      10.34 - 1.83 * p,
      0.065 * (1 - p),
    )
  } else if (t < 6.5) {
    const p = (t - 5) / 1.5,
      pt = bag.localToWorld(v(0.24, -1.29, 0))
    look(
      pt.x - 0.52 + 0.64 * p,
      pt.y + 0.18 - 0.28 * p,
      pt.z + 1.85 - 0.24 * p,
      ...pt.toArray(),
      1.84 - 0.26 * p,
      0.08,
    )
  } else if (t < 9.93) {
    const q = curve.getPointAt(u),
      dist = 1.84 + 0.6 * sin(u * PI) + 0.44 * u
    look(
      q.x - 0.48 + 0.84 * u,
      q.y + 0.38 * cos(PI * u),
      q.z + dist,
      ...q.toArray(),
      dist - 0.014,
      -0.1 + 0.22 * u,
    )
  } else if (t < 12.31) {
    const p = (t - 9.93) / 2.38
    look(
      -0.64 + p * 1.86,
      0.6,
      4.1 + p * 0.95,
      0.54,
      0.33,
      0.72,
      3.35 + p * 0.95,
      -0.06 + 0.08 * p,
    )
  } else if (t < 13.33) {
    const p = t - 12.31
    look(2.92 + p, 1.17, 1.01, 3.92, 1.06, -1.86, 2.94, -0.07)
  } else if (t < 16) {
    const p = t - 13.33
    look(
      0.22 + 0.32 * p,
      0.48,
      9.48 - p * 0.62 + 1.54 * ease((p - 2.01) / 0.37),
      0.46,
      0.02 + lift * 12,
      0,
      8.74 - p * 0.62 + 1.5 * ease((p - 2.01) / 0.37),
      0.012 * sin(57 * t) * wind,
    )
  } else if (exit) {
    const p = t - 16,
      k = clamp((p - 0.24) / 0.97),
      f = Math.max(0, p - 0.22)
    const sc = (1 - 0.99 * ease(k)) * (1.19 + 0.21 * sin(p * 8))
    head.scale.setScalar(sc)
    head.position.set(0.07 * sin(15 * p), -3.4 + 3.4 * ease(p / 0.3) + 0.58 * k, 1.55 - 6 * k)
    head.rotation.set(5 * k, 1.8 * k, 1.3 * p)
    for (const { o, i, j } of panels) {
      o.position.set(i * (1.3 + f * 6), j * (1.3 + f * 7) - f * f * 7, -0.18 - 10 * f)
      o.rotation.set(f * 7, f * 3 * i, 4 * f * j)
      o.visible = i !== 0 || j !== 0 || f < 0.08
    }
    for (const { o, a, d } of debris) {
      o.visible = f > 0
      const radius = 0.5 + 1.3 * d + f * (1.6 + 4 * d)
      o.position.set(radius * cos(a), radius * sin(a) - f * f, f * (2 + d * 3))
      o.rotation.set(a + f * 9, f * 8, a)
    }
    look(
      0.33 * sin(4 * p),
      0.13,
      9 + 1.4 * p,
      0,
      0,
      0,
      8.34 + 3 * p,
      0.07 * sin(p * 4) + 0.05 * peak(p - 0.31, 0.1) * cos(p * 90),
    )
  } else {
    const p = t - 17.83
    look(-0.31 + p * 0.34, 0.4, 9.6 + 0.35 * p, 0.26, 0, 0, 9.5 + 0.5 * p)
  }
  return finish(t, (t < 1 ? 0.22 + 0.78 * flick : 1) * (1 - ease((t - 19.71) / 0.29)))
}
