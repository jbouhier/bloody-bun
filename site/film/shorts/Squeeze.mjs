import {
  ball,
  box,
  chrome,
  clamp,
  cos,
  cyl,
  dark,
  ease,
  exp,
  eyes,
  face,
  finish,
  glass,
  group,
  head,
  ink,
  ivory,
  light,
  line,
  lit,
  look,
  mat,
  mesh,
  PI,
  peak,
  rand,
  red,
  scene,
  shade,
  sin,
  steel,
  T,
  tex,
  white,
} from './studio.mjs'

for (const o of scene.children) o.visible = o === head || !!o.isLight
scene.background = new T.Color(0x160e0b)
scene.fog = new T.FogExp2(0x27150a, 0.032)
const keys = scene.children.filter((o) => o.isLight)
keys[0].position.set(-3, 3, 4)
keys[1].color.set(0xffad4e)
keys[1].intensity = 62
keys[2].color.set(0x91baff)
const black = mat(0x19191e, 0.28, 0.74),
  rubber = mat(0x171219, 0.48),
  yellow = mat(0xf99911, 0.34, 0.51),
  gold = mat(0xffbe52, 0.24, 0.8),
  copper = mat(0xb7511f, 0.28, 0.75)
const hot = lit(0xff8527, 4),
  on = light(0xff450a, 6, -3, 1, -1),
  spark = light(0xff7d13, 0, 0, 0.2, 1)
const scratch = tex.clone()
scratch.wrapS = scratch.wrapT = T.RepeatWrapping
scratch.repeat.set(0.55, 7)
scratch.needsUpdate = true
const brushed = mat(0x79787c, 0.29, 0.83, { bumpMap: scratch, bumpScale: 0.00045 })
for (let i = -8; i < 9; i++) {
  const x = i * 1.35
  box(scene, black, x, 1, -6, 1.32, 14, 0.6)
  cyl(scene, i % 3 ? steel : copper, x - 0.4, 1, -5, 0.108, 14)
  if (i % 2) box(scene, hot, x, 1, -5, 0.053, 7, 0.05)
  for (let j = 0; j < 12; j++)
    box(scene, j === 3 && i % 2 ? hot : steel, x - 0.18, j * 0.18 + 1, -5.5, 0.55, 0.06, 0.2)
}
for (let i = 0; i < 85; i++)
  ball(scene, i % 4 ? hot : white, rand() * 13 - 6.5, rand() * 7 - 3, -4, 0.012 + rand() * 0.036)
const press = group(scene)
function disc(p, m, y, r, h) {
  const o = cyl(p, m, 0, y, 0, r, h)
  return o
}
function rimAt(p, m, y, r, h) {
  const o = mesh(p, new T.TorusGeometry(r, h, 16, 120), m, 0, y, 0)
  o.rotation.x = PI / 2
}
function bolt(p, x, y, z, r) {
  cyl(p, black, x, y, z, r * 1.22, r * 0.38)
  mesh(p, new T.CylinderGeometry(r, r, r * 0.82, 6), chrome, x, y + r * 0.33, z)
  mesh(p, new T.CylinderGeometry(r * 0.49, r * 0.49, 0.008, 6), rubber, x, y + r * 0.75, z)
}
for (const s of [-1, 1]) {
  const leg = group(scene, 3.43 * s, 0, -0.76)
  disc(leg, chrome, 2, 0.22, 11)
  disc(leg, brushed, -0.82, 0.44, 2.7)
  for (let j = 0; j < 8; j++) disc(leg, j === 2 ? yellow : black, -0.43 + j * 0.11, 0.46, 0.055)
  disc(leg, black, 5, 0.37, 2.8)
  line(
    leg,
    copper,
    [
      [s * 0.2, -2, -0.7],
      [s * 0.64, 1, -0.7],
      [s * 0.55, 3.7, -0.7],
      [0, 5, -0.7],
    ],
    0.073,
  )
  for (let j = 0; j < 5; j++)
    box(leg, j % 2 ? hot : dark, 0, 0.64 + j * 0.16, -0.62, 0.44, 0.09, 0.18)
}
disc(scene, black, -0.64, 3.64, 1.16)
disc(scene, brushed, -0.16, 3.06, 0.3)
disc(scene, black, -0.014, 2.52, 0.028)
for (const r of [2.52, 2.63, 2.97]) rimAt(scene, chrome, -0.013, r, 0.015)
for (let j = 0; j < 28; j++)
  bolt(scene, 3.25 * sin((j * PI) / 14), -0.028, 3.25 * cos((j * PI) / 14), 0.085)
disc(press, brushed, 0.17, 2.83, 0.34)
disc(press, black, 0.48, 2.93, 0.37)
disc(press, brushed, 0.72, 2.89, 0.14)
disc(press, black, 0.93, 2.46, 0.32)
disc(press, chrome, 3.55, 1.12, 5.4)
for (let i = 0; i < 5; i++) disc(press, i === 2 ? yellow : steel, 1.01 + 0.115 * i, 1.5, 0.084)
for (let i = 0; i < 3; i++) rimAt(press, chrome, 0.045 + i * 0.074, 2.822, 0.014)
for (let i = 0; i < 40; i++) {
  const g = new T.CylinderGeometry(2.938, 2.938, 0.293, 12, 1, true, (2 * PI * i) / 40, 0.08),
    p = g.attributes.position
  for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) + p.getY(j) * 0.64)
  mesh(press, g, yellow, 0, 0.48, 0).rotation.y = 0
}
for (let j = 0; j < 26; j++)
  bolt(press, 2.66 * sin((j * PI) / 13), 0.79, 2.66 * cos((j * PI) / 13), 0.078)
const gauge = group(scene, -3.31, 2.3, -0.41)
gauge.rotation.x = PI / 2
gauge.rotation.z = -0.19
disc(gauge, chrome, 0, 0.57, 0.31)
disc(gauge, black, 0.153, 0.51, 0.04)
disc(gauge, ivory, 0.178, 0.453, 0.018)
for (let j = 0; j < 41; j++) {
  const p = group(gauge)
  p.rotation.y = -2.25 + (4.5 * j) / 40
  box(
    p,
    j < 34 ? ink : red,
    0,
    0.19,
    -0.38,
    j % 5 ? 0.009 : 0.022,
    0.008,
    j % 5 ? 0.051 : 0.104,
    0.002,
  )
}
const pointer = group(gauge)
box(pointer, red, 0, 0.204, -0.125, 0.025, 0.012, 0.45, 0.006)
disc(gauge, chrome, 0.217, 0.067, 0.036)
disc(gauge, glass, 0.24, 0.471, 0.024)
const contact = shade(scene, 0, 0.009, 0, 4.8, 2.58, 1)
contact.rotation.x = -PI / 2
const chip = group(scene),
  lid = group(chip, 0, 0.139, -0.26)
box(chip, rubber, 0, 0.089, 0, 0.855, 0.15, 0.598, 0.05)
box(chip, gold, 0, 0.142, 0, 0.82, 0.023, 0.57, 0.01)
box(lid, red, 0, 0.058, 0.26, 0.79, 0.09, 0.533, 0.042)
for (let i = -3; i <= 3; i++)
  for (const side of [-1, 1]) {
    box(chip, gold, 0.108 * i, 0.051, 0.323 * side, 0.053, 0.047, 0.103, 0.013)
    box(chip, gold, 0.108 * i, 0.026, 0.377 * side, 0.054, 0.055, 0.049, 0.012)
  }
const emblem = head.clone()
lid.add(emblem)
emblem.position.set(0, 0.135, 0.251)
emblem.rotation.set(-PI / 2, 0, 0)
emblem.scale.set(0.153, 0.153, 0.093)
const pageMats = [ivory, mat(0xffce62), mat(0xeb3619), mat(0x91c8c7)]
const paper = []
const paperGeo = new T.BufferGeometry()
paperGeo.setAttribute(
  'position',
  new T.Float32BufferAttribute(
    [-0.5, -0.65, 0, 0.5, -0.65, 0, 0.5, 0.34, 0, 0.18, 0.65, 0, -0.5, 0.65, 0, 0.18, 0.34, 0.06],
    3,
  ),
)
paperGeo.setIndex([0, 1, 5, 1, 2, 5, 3, 4, 5, 4, 0, 5])
paperGeo.computeVertexNormals()
const foldGeo = new T.BufferGeometry()
foldGeo.setAttribute(
  'position',
  new T.Float32BufferAttribute([0.18, 0.65, 0, 0.18, 0.34, 0.06, 0.5, 0.34, 0], 3),
)
foldGeo.computeVertexNormals()
const fold = mat(0xac8760)
fold.side = T.DoubleSide
for (let j = 0; j < 176; j++) {
  const m = pageMats[j % 3 === 0 ? 0 : j % 4]
  m.side = T.DoubleSide
  const o = mesh(scene, paperGeo, m)
  mesh(o, foldGeo, fold)
  const dir = rand() * PI * 2,
    d = 0.84 + rand() * 2.47
  paper.push({
    o,
    x: cos(dir) * d,
    z: sin(dir) * d,
    y: 0.05 + rand() * 0.17,
    r: rand() * PI,
    k: rand(),
    s: 0.26 + rand() * 0.36,
    t: 15.29 + rand() * 0.81,
  })
}
const sparks = []
for (let i = 0; i < 63; i++) {
  const o = ball(scene, i % 3 ? hot : white, 0, 0, 0, 0.015, 0.014, 0.015)
  sparks.push({ o, a: rand() * 6.283, d: rand() })
}
window.frame = (t) => {
  const squish = ease((t - 6.73) / 3.97),
    impact = t - 10.7,
    reveal = ease((t - 11.36) / 1.84),
    release = t - 15.21
  const squash = 1 - squish * 0.974
  const y = 2.48 * squash + 1.48 * (1 - ease((t - 4.64) / 2.09)) + 4.96 * reveal
  const thump = peak(impact, 0.084)
  press.position.y = y
  pointer.rotation.y =
    2.22 -
    (1.34 * ease((t - 3.12) / 1.47) + 3.13 * ease((t - 4.63) / 6.07)) +
    4.18 * reveal +
    0.025 * sin(72 * t)
  const hop = clamp((t - 16.33) / 1.45),
    spring = 4 * hop * (1 - hop)
  head.visible = t < 10.7 || t >= 16.33
  chip.visible = t >= 10.7 && t < 16.73
  chip.position.set(0, Math.max(0, 2.9 * release - 9 * release ** 2), 0)
  chip.scale.setScalar(1 - ease((t - 16.33) / 0.34))
  lid.rotation.x = -1.85 * ease(release / 0.215)
  const grow = ease((t - 16.33) / 0.71),
    bounce = sin(15 * (t - 17.78)) * exp(-4 * Math.max(t - 17.78, 0)) * (t >= 17.78 ? 1 : 0)
  const width = t < 11 ? 1 + 0.48 * squish : grow * (1 + 0.138 * bounce)
  const h = t < 11 ? squash : grow * (1 - 0.18 * bounce)
  head.scale.set(width, h, width)
  head.position.set(0, 1.205 * h + spring * 1.14, 0)
  head.rotation.set(
    t < 11 ? -0.16 * ease((t - 2) / 1.34) * (1 - squish) : 0.21 * spring,
    t < 11 ? 0.09 * sin(t * 2) : 0.31 * sin(5 * hop) * spring,
    0.04 * sin(t * 2) * (1 - squish) + 0.19 * spring,
  )
  face(
    1 -
      peak(t - 1.34, 0.117) -
      peak(t - 5.67, 0.083) -
      0.98 * ease((t - 8.36) / 0.92) * (1 - grow) -
      peak(t - 18.78, 0.099),
    1 - ease((t - 3.2) / 0.8) * (1 - grow),
  )
  for (const eye of eyes) eye.position.y = 0.512 + 0.049 * ease((t - 2.45) / 0.65) * (1 - squish)
  contact.scale.set(t < 11 ? width : 0.24 + 0.77 * grow, 1, 1)
  spark.position.set(0, 0.36, 1.42)
  spark.intensity = thump * 26 + peak(release - 0.1, 0.1) * 9
  on.intensity = 3 + 3 * sin(6 * t)
  for (const { o, a, d } of sparks) {
    o.visible = impact > 0 && impact < 0.67
    const r = 1.8 + impact * (5 + 5 * d)
    o.position.set(r * cos(a), 0.06 + Math.max(0, impact * (6 * d - 10 * impact)), r * sin(a))
  }
  for (const { o, x, y, z, r, k, s, t: start } of paper) {
    const dt = t - start,
      f = clamp(dt / (1.46 + k * 1.81)),
      arc = 4 * f * (1 - f),
      p = 1 - (1 - f) ** 2
    o.visible = dt > 0
    o.position.set(
      x * p + 0.54 * arc * sin(dt * 5 + r),
      0.3 * (1 - f) + y * f + arc * (2.2 + 3.25 * k),
      z * p - 0.74 * arc,
    )
    o.scale.setScalar(s * ease(dt / 0.23))
    o.rotation.set(PI * 0.5 + arc * (3 * sin(dt * 4 + r)), arc * dt, r + arc * cos(7 * dt + r) * 2)
  }
  if (t < 3.05) {
    look(-1.7 + 0.66 * t, 1.6 + 0.12 * t, 7.14 + 0.31 * t, 0, 1.36, 0.32, 6.34 + 0.31 * t, -0.043)
  } else if (t < 4.64) {
    const p = t - 3.05
    look(-2.8 - 0.38 * p, 2.47, 2.58 - 0.17 * p, -3.31, 2.3, -0.22, 2.85 - 0.2 * p, 0.12)
  } else if (t < 7.52) {
    const p = t - 4.64
    look(
      1.65 - 0.76 * p,
      1.01 + 0.23 * p,
      12.56 - 0.73 * p,
      0,
      1.98 - 0.17 * p,
      0,
      12.01 - 0.73 * p,
    )
  } else if (t < 9.05) {
    const p = t - 7.52
    look(-2.24 + 0.91 * p, 1.76 - 0.89 * p, 5.09, 0, h * 1.57, 0.42, 4.57 - 0.53 * p, 0.046)
  } else if (t < 11.55) {
    const p = t - 9.05
    look(-0.21, 0.63 - 0.17 * p, 9.39 - 0.18 * p, 0, 0.62 - 0.14 * p, 0, 8.24, 0.018 * thump)
  } else if (t < 13.48) {
    const p = t - 11.55
    look(2.91 - 0.66 * p, 1.58, 5.57 - 1.62 * p, 0, 0.16, 0, 6.15 - 1.56 * p, -0.06)
  } else if (t < 15.34) {
    const p = t - 13.48
    look(0.68 - 0.41 * p, 1.65 + 0.045 * p, 1.035 - 0.12 * p, 0, 0.15, 0, 1.75 - 0.043 * p, 0.04)
  } else {
    const p = t - 15.34,
      q = ease(p / 0.94)
    look(
      -1.54 + 2.49 * ease(p / 4.7),
      2.97 + 0.53 * sin(p),
      7.6 + 4.2 * q - 3 * ease((p - 2) / 2.65),
      0,
      1.07 + q * 0.81 - 0.53 * ease((p - 2) / 2.45),
      0,
      7.55 + 3.9 * q - 3 * ease((p - 2) / 2.65),
      -0.067 * (1 - ease(p / 3)),
    )
  }
  return finish(t, ease((t + 0.05) / 0.35) * (1 - ease((t - 19.72) / 0.28)))
}
