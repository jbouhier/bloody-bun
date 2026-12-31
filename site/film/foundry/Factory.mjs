// An ironworks at shift change. Animated props live under their own shot roots.
const root = () => group(scene),
  yard = root(),
  floorSet = root(),
  office = root(),
  foundry = root()
const orange = lit(0xf9650d, 2),
  ash = mat(0x302425),
  windowLight = lit(0xff973f, 2.5)
function polygon(p, m, pts, depth, z = 0) {
  let s = new T.Shape(pts.map((a) => new T.Vector2(...a)))
  return mesh(p, new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }), m, 0, 0, z)
}
function skyline(p) {
  const sun = disk(p, windowLight, 1, 2, -10, 3.2, 0.1)
  glow(p, 1, 2, -9.7, 0xff6818, 18, 0.63)
  let smoke = []
  for (let j = 0; j < 22; j++) {
    let x = j * 1.17 - 12,
      y = rand() * 3 - 2.5,
      z = -9 + rand() * 2.5
    block(p, ash, x, y - 2.8, z, 1.21, 5.6, 1)
    let h = 1.2 + rand() * 3.8
    mesh(p, new T.CylinderGeometry(0.21, 0.37, h, 24), rust, x, y + h / 2, z)
    for (let k = 0; k < 3; k++) cyl(p, steel, x, y + h - 0.23 * k, z, 0.27, 0.083)
    for (let k = 0; k < 6; k++)
      block(p, k % 4 ? orange : dark, x, y - 0.31 - k * 0.29, z + 0.515, 0.68, 0.091, 0.036)
    for (let k = 0; k < 7; k++) smoke.push({ o: glow(p, x, y + h, z, 0x986953, 2, 0.26), x, y: y + h, k })
  }
  return (t) => {
    for (let { o, x, y, k } of smoke) {
      let u = frac(t * 0.24 + k / 7)
      o.position.setX(x + u * u * 2.6)
      o.position.y = y + u * 3.6
      o.material.opacity = 0.44 * (1 - u)
      o.scale.setScalar(0.48 + u * 2.4)
    }
  }
}
const sky = skyline(yard),
  city = skyline(office)
function factoryIcon(p, x, y, z, s, m) {
  let a = group(p, x, y, z)
  a.scale.setScalar(s)
  polygon(
    a,
    m,
    [
      [-1, -0.6],
      [1, -0.6],
      [1, 0.98],
      [0.65, 0.98],
      [0.58, 0.17],
      [0.27, 0.48],
      [0.27, 0.12],
      [-0.36, 0.48],
      [-0.36, 0.13],
      [-1, 0.48],
    ],
    0.051,
  )
  for (let i = -1; i < 2; i++) block(a, brass, i * 0.56, -0.29, 0.059, 0.28, 0.19, 0.02)
  return a
}
function dropIcon(p, x, y, z, s, m) {
  let q = group(p, x, y, z)
  q.scale.setScalar(s)
  disk(q, m, 0, -0.17, 0, 0.37, 0.052)
  polygon(
    q,
    m,
    [
      [-0.335, -0.04],
      [0.335, -0.04],
      [0, 0.68],
    ],
    0.052,
    -0.025,
  )
  return q
}
function panel(p, x, y, z, w, h) {
  let g = group(p, x, y, z)
  box(g, steel, 0, 0, 0, w, h, 0.4, 0.114)
  box(g, metal, 0, 0, 0.187, w - 0.16, h - 0.15, 0.12, 0.05)
  for (let s of [-1, 1])
    for (let k of [-1, 1]) rivet(g, s * (w / 2 - 0.14), k * (h / 2 - 0.148), 0.267, 0.067)
  return g
}
const gates = []
for (let s of [-1, 1]) {
  let g = group(yard, s * 1.68, 0.12, 0.25)
  gates.push(g)
  panel(g, 0, 0, 0, 3.36, 4.63)
  for (let i = 0; i < 5; i++) block(g, carbon, -1.18 + i * 0.59, 0, 0.241, 0.33, 4, 0.045)
  for (let y of [-1.67, 1.67]) chevron(g, 0, y, 0.34, 3.32, 0.29)
  for (let y of [-1, 0, 1]) box(g, steel, -s * 1.5, y, 0.31, 0.26, 0.68, 0.24)
  let tower = group(yard, s * 4, 0.5, -0.6)
  for (let i = 0; i < 4; i++) {
    cyl(tower, i % 2 ? rust : metal, s * (i * 0.53 - 0.64), 0, 0, 0.25, 10)
    for (let j = 0; j < 4; j++) cyl(tower, chrome, s * (i * 0.53 - 0.64), j * 1.62 - 2.23, 0, 0.29, 0.093)
  }
}
const seal = group(yard, 0, 0.23, 0.83)
disk(seal, carbon, 0, 0, 0, 1.13, 0.2)
hoop(seal, brass, 0, 0, 0.1, 0.924, 0.103)
studs(seal, 0, 0, 0.14, 1.057, 16, 0.052)
dropIcon(seal, 0, 0, 0.14, 1.08, stopRed)
glow(seal, 0, 0, 0.32, 0xff1200, 2.31, 0.31)
block(yard, metal, 0, -2.07, -0.6, 20, 0.4, 12)
const hero = makeActor(yard)
hero.base.position.set(0, -0.26, -1.11)
hero.base.scale.setScalar(0.96)
const wheels = []
for (let s of [-1, 1]) {
  for (let j = 0; j < 6; j++) {
    let x = s * (j * 1.1 + 0.37),
      h = 6 + j * 0.32
    cyl(foundry, j % 3 ? metal : rust, x, 0.5, -4.8, 0.43, h * 2)
    for (let k = -3; k <= 3; k++) cyl(foundry, steel, x, k * 1.42, -4.8, 0.49, 0.108)
    block(foundry, j % 2 ? teal : orange, x - 0.55, -0.2, -5.3, 0.093, 11, 0.08)
  }
  for (let j = 0; j < 3; j++)
    wheels.push(wheel(foundry, s * (0.85 + j * 2.76), 1.34 - (j % 2) * 2, -3.84, 1.39 + j * 0.17))
  for (let k = 0; k < 3; k++) {
    let x = (3.1 + k * 0.48) * s
    line(
      foundry,
      k % 2 ? rust : steel,
      [
        [x, -4, -2.25],
        [x, 1.35 + k * 0.44, -2.25],
        [x - s * 0.38, 1.9 + k * 0.44, -2.25],
        [0, 1.96 + k * 0.44, -2.25],
      ],
      0.166,
    )
    for (let j = -3; j < 2; j++) cyl(foundry, brass, x, 0.78 * j, -2.25, 0.188, 0.081)
  }
  valve(foundry, 3.42 * s, 0.39, -1.98, 0.54)
}
const dust = []
for (let i = 0; i < 88; i++)
  dust.push({
    o: glow(foundry, 0, 0, rand() * 4.7 - 3.5, 0xffb35c, 0.026 + rand() * 0.074, 0.58),
    x: rand() * 13 - 6.5,
    y: rand() * 7,
  })
function pendant(p, x, y, z, s) {
  let o = group(p, x, y, z)
  o.scale.setScalar(s)
  cyl(o, carbon, 0, 2, 0, 0.041, 4)
  cyl(o, brass, 0, 0.26, 0, 0.154, 0.22)
  mesh(o, new T.CylinderGeometry(0.196, 0.56, 0.3, 36), teal)
  cyl(o, bulb, 0, -0.153, 0, 0.525, 0.046)
  glow(o, 0, -0.23, 0.11, 0xffb64d, 2.16, 0.46)
}
for (let i = -2; i < 3; i++) pendant(foundry, i * 2.36, 2.01, -1.3, 0.9)
function belt(p, y, z, width = 13) {
  let g = group(p, 0, y, z)
  box(g, carbon, 0, -0.48, 0, width, 0.864, 2.5, 0.17)
  const strips = []
  for (let i = 0; i < 32; i++) {
    let x = width * (i / 32 - 0.5)
    strips.push(box(g, steel, x, -0.083, 0, width / 32 - 0.021, 0.155, 2.57))
    disk(g, metal, x, -0.45, 1.256, 0.175, 0.125)
    rivet(g, x, -0.45, 1.332, 0.081)
  }
  chevron(g, 0, -0.827, 1.27, width, 0.248)
  return (x) => {
    for (let i = 0; i < 32; i++) strips[i].position.x = width * (frac(i / 32 + x / width) - 0.5)
  }
}
const shift = group(floorSet),
  run = belt(shift, -1.39, 0),
  rear = belt(shift, 0.37, -2.4)
let staff = []
for (let i = 0; i < 10; i++) {
  let a = makeActor(shift, i === 1)
  staff.push(a)
  a.base.scale.setScalar(i < 4 ? 0.723 : 0.347)
}
function file(p, m, x, y, z, size) {
  let g = group(p, x, y, z)
  g.scale.setScalar(size)
  polygon(
    g,
    m,
    [
      [-0.4, -0.52],
      [0.4, -0.52],
      [0.4, 0.248],
      [0.137, 0.52],
      [-0.4, 0.52],
    ],
    0.039,
  )
  polygon(
    g,
    ivory,
    [
      [0.135, 0.52],
      [0.4, 0.248],
      [0.135, 0.248],
    ],
    0.042,
  )
  dropIcon(g, 0, -0.072, 0.065, 0.43, carbon)
  return g
}
const docs = Array.from({ length: 4 }, (_, i) => file(shift, i % 2 ? gold : teal, 0, -0.87, 0.1, 1))
const packing = group(floorSet),
  press = group(packing),
  stack = group(packing),
  stamp = group(packing)
const conveyor = belt(packing, -1.34, 0)
for (let j = 0; j < 33; j++) {
  let g = file(stack, j % 3 ? teal : navy, (rand() - 0.5) * 0.15, j * 0.051, 0.04, 1.48)
  g.rotation.set(-PI / 2, (rand() - 0.5) * 0.28, (rand() - 0.5) * 0.2)
  block(g, ivory, 0, -0.5, 0, 0.752, 0.021, 0.021)
}
stack.position.set(-0.88, -1.29, 0)
for (let x of [-1.19, 1.19]) {
  cyl(press, chrome, x, 1.98, 0, 0.272, 3.42)
  for (let j = 0; j < 4; j++) cyl(press, metal, x, 0.72 + 0.13 * j, 0, 0.34, 0.093)
}
box(press, steel, 0, 0.305, 0, 4.62, 0.61, 2.44, 0.12)
chevron(press, 0, 0.334, 1.23, 4.47, 0.315)
box(press, chrome, 0, 0.044, 0, 4.4, 0.142, 2.22)
const victim = makeActor(packing)
victim.base.scale.setScalar(0.603)
const bundled = file(packing, gold, 0, -0.5, 0, 1.51)
const stain = ball(packing, blood, 0, -1.31, 0, 1.59, 0.042, 1.06)
const alarm = signal(packing, 2.69, -1.32, 0.17, 1.5)
const clock = group(floorSet)
disk(clock, brass, 0, 0, 0, 1.39, 0.37)
disk(clock, ink, 0, 0, 0.188, 1.27, 0.14)
disk(clock, ivory, 0, 0, 0.268, 1.155, 0.11)
for (let i = 0; i < 48; i++) {
  let n = group(clock)
  n.rotation.z = (i * PI) / 24
  block(n, i < 6 ? red : ink, 0, 0.99, 0.334, i % 4 ? 0.017 : 0.041, i % 4 ? 0.1 : 0.205, 0.015)
}
const needle = group(clock)
box(needle, red, 0, 0.31, 0.395, 0.071, 1.38, 0.042)
disk(clock, steel, 0, 0, 0.462, 0.127, 0.068)
hoop(clock, chrome, 0, 0, 0.28, 1.24, 0.047)
const crates = group(floorSet),
  packRun = belt(crates, -1.39, 0),
  boxes = []
for (let j = 0; j < 5; j++) {
  let p = group(crates)
  boxes.push(p)
  box(p, mat(0xaf6026, 0.64), 0, 0, 0, 1.37, 1.33, 1.35, 0.069)
  for (let s of [-1, 1]) {
    box(p, glove, s * 0.45, 0, 0, 0.096, 1.36, 1.38)
    block(p, brass, s * 0.49, 0, 0.7, 0.045, 1.32, 0.02)
  }
  dropIcon(p, 0, 0, 0.694, 0.71, red)
}
for (let s of [-1, 1]) {
  cyl(crates, chrome, s * 1.09, 1.4, -0.4, 0.139, 4.35)
  box(crates, metal, s * 1.09, 0.68, 0, 0.461, 1.34, 1.76)
}
const picker = group(crates)
box(picker, brass, 0, 0, 0, 1.63, 0.296, 1.29)
cyl(picker, steel, 0, 2, 0, 0.32, 4)
chevron(picker, 0, 0, 0.655, 1.56, 0.17)
function burst(p, x, y, z, count = 68) {
  const list = Array.from({ length: count }, (_, i) => {
    let a = rand() * PI * 1.75 - 0.36,
      w = 0.03 + rand() ** 2 * 0.149,
      k = 1 + rand() * 7
    let o = ball(p, i % 4 ? ruby : blood, 0, 0, 0, w, w, w)
    return { o, x: cos(a) * k, y: 1.44 + abs(sin(a)) * k, z: rand() * 3.15, w }
  })
  return (t) => {
    for (let a of list) {
      let { o } = a
      o.visible = t >= 0 && t < 1.44
      if (!o.visible) continue
      o.position.set(x + a.x * t, y + a.y * t - 8 * t * t, z + a.z * t)
      o.visible = o.position.y > y - 0.67
      o.rotation.z = Math.atan2(a.y - 16 * t, a.x)
      o.scale.x = a.w * (1 + abs(a.y - 16 * t) * 0.36)
    }
  }
}
const slam = burst(packing, 0.51, -1.12, 0.85, 107),
  cap = hat(packing, true)
function animate(t) {
  let j =
    t < 3 ? yard : t < 6.75 ? shift : t < 11.875 ? packing : t < 13.25 ? clock : t < 16.25 ? crates : null
  yard.visible = j === yard
  office.visible = false
  foundry.visible = !yard.visible
  for (let part of floorSet.children) part.visible = j === part
  pulse.intensity = 0
  wheels.forEach((w, i) => (w.rotation.z = (i % 2 ? 1 : -1) * 0.45 * t))
  for (let { o, x, y } of dust)
    o.position.set(x + 0.26 * cos(t * 1.6 + y), frac((y + t * 0.26) / 7) * 7 - 3.5, o.position.z)
  if (j === yard) {
    sky(t)
    let u = step(t, 0.91, 2.1)
    for (let i = 0; i < 2; i++) gates[i].position.x = (i * 2 - 1) * (1.68 + 3.24 * u)
    seal.position.y = 0.23 + 3.42 * step(t, 0.57, 1.37)
    seal.rotation.z = 1.57 * step(t, 0.34, 0.98)
    hero.act(t, 0, u)
    hero.base.position.z = -1.11 + 1.56 * step(t, 1.31, 3.05)
    look(-0.95 + 0.34 * t, 0.18 + 0.1 * t, 13.3 - 1.93 * t, 0, 0.03, 0, 12.6 - 1.85 * t, 0.041 * (1 - t / 3))
  } else if (j === shift) {
    let q = t - 3
    run(q * 1.46)
    rear(-q)
    staff.forEach((a, i) => {
      let front = i < 4,
        x = front ? (i - 1) * 4.12 - 2.97 + q * 1.46 : (((i - 4) * 2.24 - 3 - q + 12.72) % 13.44) - 6.72
      a.base.position.set(x, front ? -0.2 : 0.95, front ? 0 : -2.36)
      a.act(t + i, 0, 1)
      a.body.rotation.y = front ? 0.18 : -0.25
      if (front) {
        docs[i].position.x = x + 2.07
        docs[i].rotation.z = 0.14 * sin(q * 4 + i)
      }
    })
    look(
      -1.8 + q * 1.02,
      0.46,
      10.66 - 0.98 * q,
      -1.46 + 0.82 * q,
      -0.03,
      0,
      10.35 - 0.96 * q,
      0.049 * sin(q),
    )
  } else if (j === packing) {
    let q = t - 6.75,
      u = t - 9.125,
      f = step(t, 8.76, 9.125),
      rise = step(t, 9.42, 10.31)
    conveyor(min(q, 1.74) * 1.43 + max(0, q - 3.73) * 1.67)
    stack.position.x = -0.88 - 2.49 * (1 - step(q, 0, 1.68))
    stack.visible = victim.base.visible = u < 0
    stack.scale.y = 1 - 0.963 * f
    victim.base.scale.y = 0.603 * (1 - 0.975 * f)
    victim.base.position.set(0.93, -1.33 + 1.64 * victim.base.scale.y, 0.07)
    victim.act(t, step(q, 0.97, 1.66), 0, -0.09)
    press.position.y = 1.48 - 2.76 * f + 2.92 * rise
    alarm.material.opacity = 0.52 + 0.4 * sin(22 * t)
    pulse.intensity = peak(u, 0.126) * 12 + step(q, 0.97, 1.6) * (1.6 + sin(19 * t))
    pulse.position.set(2.32, -0.42, 1.15)
    cap.visible = stain.visible = bundled.visible = u >= 0
    cap.position.set(0.93 + u * 1.97, -1.21 + max(0, u * 7 - 6 * u * u), 1.46)
    cap.scale.setScalar(0.53)
    cap.rotation.z = u * 6
    slam(u)
    bundled.position.x = -0.28 + max(0, q - 3.73) * 1.67
    bundled.rotation.x = -1.56 * (1 - rise)
    bundled.position.y = -1.274 + 0.74 * rise
    if (q < 1.37) look(-2.15 + q, 1.41, 10.6 - 0.88 * q, -0.5, -0.14, 0, 10 - q, -0.047)
    else if (u < -0.26) look(1.84, 0.38, 4.24 - q * 0.23, 0.96, -0.07, 0.33, 3.87 - q * 0.23, -0.08)
    else if (u < 1.25) look(0.73, 0, 9.25, -0.12, -0.26, 0, 8.21, 0.052 * sin(81 * u) * peak(u, 0.19))
    else look(0.36 + u * 0.42, 0.98, 6.56, -0.27 + max(0, q - 3.73) * 1.67, -0.48, 0, 6.51, 0.038)
  } else if (j === clock) {
    let q = t - 11.875
    needle.rotation.z = -4.8 * ease(q * 3.4) - 0.49 * sin(q * 39) * exp(-3 * q)
    look(-1.7 + 1.4 * q, 0.41, 7.12 - q, 0, 0, 0, 6.81 - q, -0.11 + q * 0.13)
  } else if (j === crates) {
    let q = t - 13.25
    packRun(t * 2.8)
    for (let i = 0; i < boxes.length; i++) {
      let x = q * 2.8 + (i - 2) * 2.71 - 4.1
      boxes[i].position.set(x, -0.7 + 3 * (1 - step(x, -0.94, 0.02)), 0)
      boxes[i].rotation.z = -0.11 * peak(x - 0.16, 0.31)
    }
    picker.position.y = 0.15 + 2.82 * (1 - peak(frac((q * 2.8 - 4.1) / 2.71 + 0.5) - 0.5, 0.16))
    look(2.71 - 1.4 * q, 0.88, 9.22 - 0.44 * q, 0.28, -0.18, 0, 8.59 - q * 0.41, 0.079)
  } else late(t)
}
window.frame = (t) => {
  animate(t)
  return finish(t, step(t, 0, 0.43) * (1 - step(t, 39.43, 40)))
}
// Safety inspection
const saw = group(floorSet),
  controls = group(floorSet),
  button = group(floorSet),
  mill = group(floorSet),
  counter = group(floorSet),
  award = group(floorSet),
  epilogue = group(floorSet)
const victims = [],
  churn = []
for (let i = 0; i < 5; i++) {
  const x = (i - 2) * 2.06,
    a = makeActor(saw, false),
    h = hat(saw, false)
  h.scale.setScalar(0.466)
  a.base.scale.setScalar(0.466)
  a.lid.visible = a.sh.visible = false
  cyl(saw, chrome, x, 2.02, 0, 0.044, 2.09)
  line(
    saw,
    brass,
    [
      [x, 1.28, 0],
      [x - 0.155, 1.033, 0],
      [x, 0.91, 0],
      [x + 0.146, 1.05, 0],
    ],
    0.052,
  )
  let bleed = burst(saw, x, 0.69, 0.18, 26)
  victims.push({ x, a, h, bleed, drip: ball(saw, ruby, x, 0.54, 0, 0.041, 0.113, 0.041) })
  const b = makeActor(mill, false)
  b.sh.visible = false
  b.base.scale.setScalar(0.407)
  churn.push({ b, x, spit: burst(mill, x * 0.66, -0.69, 0.54, 42), hardhat: hat(mill, false) })
}
const slide = group(saw),
  blade = wheel(slide, 0, 0, 0, 1.27, true)
block(slide, steel, 0.716, 1.26, -0.16, 0.34, 3.41, 0.2).rotation.z = -0.56
chevron(saw, 0, 1.79, 0, 11, 0.36)
function cross(p, x, y, z, r, m) {
  for (let i of [-1, 1]) box(p, m, x, y, z, r * 1.68, r * 0.29, 0.068, 0.015).rotation.z = i * PI * 0.25
}
panel(controls, 0, 0, 0, 6.11, 3.24)
box(controls, carbon, 0, 0.06, 0.331, 5.66, 2.59, 0.214, 0.17)
const lamps = []
for (let i = 0; i < 4; i++) {
  let x = (i - 1.5) * 1.317
  disk(controls, brass, x, 0, 0.46, 0.61, 0.148)
  disk(controls, dark, x, 0, 0.53, 0.546, 0.112)
  let g = group(controls, x, 0, 0.606)
  if (i === 3) cross(g, 0, 0, 0, 0.532, stopRed)
  else {
    block(g, mint, -0.19, -0.101, 0, 0.364, 0.107, 0.055).rotation.z = -0.8
    block(g, mint, 0.137, 0.057, 0, 0.792, 0.112, 0.055).rotation.z = 0.964
  }
  glow(g, 0, 0, 0.03, i === 3 ? 0xff2312 : 0x1afa9c, 1.37, 0.39)
  lamps.push(g)
}
for (let j = 0; j < 9; j++) block(controls, brass, -2.2 + j * 0.17, -0.96, 0.43, 0.079, 0.187, 0.06)
const lever = group(button)
button.rotation.x = 0.26
box(button, navy, 0, -0.87, 0, 4.6, 1.46, 3.1, 0.211)
cyl(button, brass, 0, -0.135, 0, 1.265, 0.21)
for (let i = 0; i < 30; i++) {
  let k = (i * PI) / 15
  block(button, ink, sin(k) * 1.084, -0.018, cos(k) * 1.084, 0.143, 0.037, 0.336).rotation.y = k + 0.4
}
cyl(button, carbon, 0, 0, 0, 0.925, 0.14)
cyl(lever, chrome, 0, 0.256, 0, 0.584, 0.44)
cyl(lever, red, 0, 0.53, 0, 0.864, 0.25)
ball(lever, red, 0, 0.644, 0, 0.868, 0.176, 0.868)
const smack = group(button)
cyl(smack, ink, 0.03, 2, 0, 0.27, 3.6)
cyl(smack, steel, 0, 0.8, 0, 0.46, 0.31)
ball(smack, glove, 0, 0.336, 0, 0.772, 0.51, 0.646)
for (let i = 0; i < 4; i++) ball(smack, glove, (i - 1.5) * 0.32, 0.24, 0.42, 0.237, 0.38, 0.294)
ball(smack, glove, -0.62, 0.35, 0.525, 0.23, 0.35, 0.272)
const teeth = []
for (let i = 0; i < 4; i++) teeth.push(wheel(mill, (i - 1.5) * 2.36, -1.43, 0.37, 1.34, true))
for (let s of [-1, 1]) {
  let z = group(mill, 3.73 * s, 1.3, 0)
  z.rotation.z = -s * 0.69
  box(z, steel, 0, 0, 0, 0.32, 5, 1.76)
}
box(mill, metal, 0, -2.32, 1.16, 10, 0.92, 0.29)
chevron(mill, 0, -2.09, 1.338, 9, 0.31)
panel(counter, 0, 0, 0, 4.62, 2.63)
chevron(counter, 0, 1.016, 0.29, 4.07, 0.235)
disk(counter, carbon, -1.11, -0.113, 0.417, 0.831, 0.18)
dropIcon(counter, -1.11, -0.136, 0.541, 1, stopRed)
let tally = []
for (let i = 0; i < 6; i++) {
  let g = group(counter, 0.074 + i * 0.331, -0.132, 0.347)
  block(g, brass, 0, 0, 0, 0.142, 1.03, 0.093)
  tally.push(g)
}
const puddle = ball(counter, blood, 0.892, -0.701, 0.537, 1.21, 0.11, 0.065)
const warning = signal(counter, 0, 1.266, 0, 1.04)
// One embossed company share, complete with the same factory silhouette as the boardroom.
let bond = group(award)
box(bond, ivory, 0, 0, 0, 4.69, 2.76, 0.094, 0.042)
for (let s of [-1, 1]) {
  for (let j = 0; j < 2; j++) {
    block(bond, brass, 0, s * (1.258 - j * 0.071), 0.056, 4.31 - j * 0.14, 0.034, 0.014)
    block(bond, brass, s * (2.143 - j * 0.071), 0, 0.055, 0.03, 2.51 - j * 0.14, 0.014)
  }
  for (let j = 0; j < 21; j++)
    block(bond, brass, -1.91 + j * 0.191, s * 1.078, 0.072, 0.063, 0.063, 0.015).rotation.z = 0.785
}
factoryIcon(bond, 0, -0.131, 0.09, 0.835, steel)
for (let j = 0; j < 7; j++)
  for (let s of [-1, 1]) {
    let x = s * (1.18 + sin(j * 0.46) * 0.338),
      y = -0.67 + j * 0.204
    ball(bond, brass, x, y, 0.071, 0.071, 0.165, 0.017).rotation.z = (j - 3) * s * 0.243
  }
let wax = group(bond, 1.639, -0.816, 0.11)
disk(wax, blood, 0, 0, 0, 0.442, 0.124)
hoop(wax, red, 0, 0, 0.076, 0.358, 0.048)
dropIcon(wax, 0, 0, 0.12, 0.367, gold)
let stampHead = group(award, 1.64, -0.8, 0)
disk(stampHead, brass, 0, 0, 0, 0.49, 0.21)
disk(stampHead, metal, 0, 0, 0.46, 0.19, 0.77)
ball(stampHead, rust, 0, 0, 0.87, 0.456)
let receipt = group(award)
cyl(receipt, ivory, 0, -0.57, 0, 0.12, 1.19)
cyl(receipt, steel, 0, 0.013, 0, 0.35, 0.179)
ball(receipt, glove, 0, 0.338, 0, 0.444, 0.316, 0.42)
for (let i = 0; i < 3; i++) ball(receipt, glove, (i - 1) * 0.197, 0.33, 0.294, 0.142, 0.236, 0.163)
ball(receipt, glove, 0.37, 0.471, 0.37, 0.159, 0.29, 0.15).rotation.z = 0.5
// Management
for (let i = -3; i <= 3; i++) box(office, steel, 2.02 * i, 0, -4, 0.14, 13, 0.14)
for (let y of [-2.2, 2.86]) box(office, brass, 0, y, -4, 13, 0.19, 0.162)
box(office, metal, 0, -1.48, 0.42, 12, 0.38, 4.95, 0.119)
box(office, brass, 0, -1.44, 2.873, 11, 0.117, 0.05)
box(office, carbon, 0.71, 0.12, -1.37, 4.74, 4.59, 0.841, 0.41)
box(office, rust, 0.71, 0.12, -1.001, 4.36, 4.32, 0.463, 0.22)
for (let i = 0; i < 11; i++) box(office, ash, 0.716 + (i - 5) * 0.349, 0, -0.741, 0.329, 3.91, 0.204, 0.12)
const boss = makeActor(office, false, true)
boss.base.position.set(0.77, -0.09, 0.15)
boss.sh.visible = false
boss.legs.forEach((leg) => (leg.visible = false))
shade(office, 0.77, -1.27, 0.27, 4, 2.5, 0.91).rotation.x = -PI / 2
shade(office, -1.38, -1.267, 1.18, 1.94, 1.6, 0.97).rotation.x = -PI / 2
box(office, ash, 0.74, -1.23, 0.14, 3.36, 0.19, 1.49, 0.094)
const cup = group(office, -1.38, -0.773, 1.236)
mesh(cup, new T.CylinderGeometry(0.559, 0.472, 1.018, 52, 1, true), ivory)
hoop(cup, ivory, -0.558, 0.022, 0, 0.284, 0.066)
cyl(cup, red, 0, -0.33, 0, 0.506, 0.121)
cyl(cup, brass, 0, 0.465, 0, 0.569, 0.077)
let logo = hat(cup, true)
logo.scale.setScalar(0.316)
logo.position.set(0, -0.019, 0.521)
let juice = cyl(cup, blood, 0, 0.382, 0, 0.51, 0.052)
line(
  office,
  metal,
  [
    [-3.54, 4, 1.22],
    [-3.54, 1.68, 1.22],
    [-3.24, 1.301, 1.22],
    [-1.925, 1.27, 1.22],
    [-1.61, 1.11, 1.22],
    [-1.61, 0.838, 1.22],
  ],
  0.179,
)
cyl(office, brass, -1.61, 0.898, 1.22, 0.243, 0.183)
const pour = cyl(office, ruby, -1.61, 0.197, 1.22, 0.072, 1.22)
let straw = group(office, -1.171, -0.677, 1.25)
let strawPath = [
  [-1.171, -0.677, 1.25],
  [-1.036, 0.015, 1.251],
  [-0.811, 0.132, 1.191],
  [0.162, 0.089, 1.17],
  [0.742, 0.221, 1.063],
]
let path = new T.CatmullRomCurve3(strawPath.map((p) => v(...p).sub(straw.position)))
mesh(straw, new T.TubeGeometry(path, 80, 0.055, 14), ivory)
for (let i = 0; i < 8; i++) {
  let p = 0.3 + i * 0.093,
    o = cyl(straw, red, ...path.getPointAt(p).toArray(), 0.058, 0.078)
  o.quaternion.setFromUnitVectors(v(0, 1, 0), path.getTangentAt(p))
}
const cheek = ball(office, ink, 0.765, 0.218, 1.033, 0.094, 0.089, 0.057)
const memorial = hat(epilogue, true)
memorial.scale.setScalar(1.16)
box(epilogue, metal, 0, -0.71, 0, 11, 0.292, 4)
ball(epilogue, blood, 0, -0.55, 0, 1.72, 0.052, 1.163)
const loose = ball(epilogue, ivory, 1.34, 0, 0.75, 0.23)
ball(loose, ink, 0, 0.04, 0.86, 0.45, 0.49, 0.162)
const finalDrop = ball(epilogue, ruby, 1.36, 0, 0.83, 0.061, 0.116, 0.063)
function late(t) {
  let cut =
    t < 19.375
      ? saw
      : t < 21.875
        ? controls
        : t < 23.5
          ? button
          : t < 26.75
            ? mill
            : t < 28.375
              ? counter
              : t < 31.75
                ? award
                : t < 37.125
                  ? office
                  : epilogue
  cut.visible = true
  foundry.visible = cut !== office
  if (cut === saw) {
    let q = t - 16.25
    slide.position.set(6.87 - 6.04 * (q - 0.33), 0.52, 1.12)
    blade.rotation.z = q * 22.1
    for (let { x, a, h, bleed, drip } of victims) {
      let f = q - 0.33 - (6.87 - x - 0.59) / 6.04
      a.base.position.set(x, 0.127 - 6.83 * max(f, 0) ** 2, 0)
      a.act(q + x, 1)
      a.base.rotation.z = max(f, 0) * 3.4
      h.position.set(x, 0.618 + 0.061 * sin(q * 5 + x), 0)
      h.rotation.z = 0.13 * sin(5 * t + x)
      bleed(f)
      drip.visible = f > 0
      drip.position.y = 0.597 - 4.01 * frac(f * 1.56) ** 2
    }
    look(1.69 - q, 1, 14.18 - 0.44 * q, 0, 0.04, 0, 14 - q * 0.46, 0.071 - q * 0.049)
  } else if (cut === controls) {
    let q = t - 19.375
    lamps.forEach((o, i) => (o.visible = q > 0.23 + 0.41 * i))
    pulse.intensity = step(q, 1.4, 1.47) * (5 + 3 * sin(25 * q))
    pulse.position.set(2, 0, 1.17)
    look(
      -2.93 + q * 2.14,
      0.67,
      9.68 - q * 1.67,
      -0.64 + q * 0.951,
      0,
      0.54,
      9.24 - q * 1.65,
      -0.067 + q * 0.068,
    )
  } else if (cut === button) {
    let q = t - 21.875,
      f = step(q, 0.33, 0.676)
    lever.position.y = -0.348 * f + 0.35 * step(q, 1.19, 1.51)
    smack.position.y = 3.44 * (1 - f) + 0.78 - 0.349 * f + 3.82 * step(q, 1.14, 1.58)
    pulse.position.set(1, 1, 1)
    pulse.intensity = 4 + sin(t * 21) * 3
    look(
      2 - q,
      2.36,
      6.72 - 0.76 * q,
      0,
      0.285,
      0,
      6.5 - q * 0.73,
      0.066 + 0.045 * peak(q - 0.673, 0.12) * sin(78 * q),
    )
  } else if (cut === mill) {
    let q = t - 23.5
    teeth.forEach(
      (o, i) => (o.rotation.z = (i % 2 ? 1 : -1) * (min(q, 2.36) * 12 + min(0.39, max(0, q - 2.36)) * 3)),
    )
    churn.forEach(({ b, x, spit, hardhat }, i) => {
      let f = q - 0.396 * i - 0.613
      b.base.position.set(0.66 * x, 3.11 - 3.78 * max(0, 1 + f * 1.26) ** 2, 0)
      b.base.visible = f < 0.11
      b.act(q + i, 1)
      b.base.rotation.z = q * 5 + i
      spit(f)
      hardhat.visible = f >= 0
      hardhat.scale.setScalar(0.383)
      hardhat.position.set(0.66 * x + f, -0.67 + 5.6 * f - 6.7 * f * f, 1)
      hardhat.rotation.z = f * 7
    })
    look(1.3 - q * 0.77, 1.64, 12.74 - 0.746 * q, 0, -0.14, 0, 12.14 - q * 0.73, 0.047 * sin(q * 4))
  } else if (cut === counter) {
    let q = t - 26.75
    warning.material.opacity = 0.5 + 0.42 * sin(q * 17)
    tally.forEach((o, i) => {
      let f = step(q, 0.22 + i * 0.093, 0.51 + i * 0.093)
      o.rotation.z = -f * PI * 0.5
      o.position.y = -0.132 - 0.49 * f
      o.scale.y = 1 - 0.681 * f
    })
    puddle.scale.x = 1.34 * step(q, 0.31, 1.16)
    look(-0.94 + q, 0.35, 7.37 - 0.41 * q, 0, 0, 0.32, 7.06 - q * 0.41, 0.045)
  } else if (cut === award) {
    let q = t - 28.375,
      f = step(q, 0, 0.44)
    bond.position.x = -8 * (1 - f)
    bond.rotation.z = 0.035 * sin(t * 5) * step(q, 1.59, 2.16)
    wax.visible = q > 1.03
    stampHead.position.z = 4.26 * (1 - step(q, 0.71, 1.044)) + 0.274 + 5 * step(q, 1.098, 1.45)
    stampHead.visible = q > 0.68 && q < 1.43
    receipt.position.set(-1.39, -4 + 2.61 * step(q, 1.58, 2.26), 0.46)
    receipt.rotation.z = -0.15 + 0.058 * sin(q * 9)
    look(-1.71 + q * 0.85, 0.316, 8.37 - q * 0.26, 0, -0.033, 0, 8.48 - q * 0.32, 0.04 * q - 0.06)
  } else if (cut === office) {
    let q = t - 31.75
    city(t)
    boss.act(t, 0.0)
    boss.lid.rotation.z = -0.095
    boss.body.rotation.z = -0.019
    let fill = step(q, 0.13, 1.64),
      sip = step(q, 2.27, 4.61)
    juice.position.y = 0.031 + 0.39 * fill - 0.31 * sip
    pour.visible = q < 1.74
    pour.position.y = 0.5 * (0.829 + juice.position.y - 0.773)
    pour.scale.y = (0.829 - juice.position.y + 0.773) / 1.22
    pour.scale.x = pour.scale.z = 0.88 + 0.11 * sin(39 * t)
    straw.rotation.z = 0.025 * sin(q * 15) * peak(q - 3.5, 0.91) - 0.37 * step(q, 4.28, 4.57)
    cheek.visible = q < 4.36
    boss.smile.visible = !cheek.visible
    boss.body.rotation.z = -0.036 + 0.04 * step(q, 4.26, 4.66)
    boss.body.getObjectByName('right').scale.y *= 1 - 0.93 * peak(q - 4.85, 0.086)
    boss.body.scale.x = 1 + 0.09 * sip - 0.026 * sin(q * 16) * peak(q - 3.5, 0.9)
    if (q < 1.72) look(-2.77 + 0.54 * q, 0.44, 5.931, -1.32, -0.29, 1.28, 4.65, 0.041)
    else
      look(
        -2.67 + q * 0.652,
        0.37,
        11.03 - 0.432 * q,
        -0.02,
        0.12,
        0.16,
        10.31 - q * 0.462,
        -0.053 + q * 0.017,
      )
  } else {
    let q = t - 37.125
    let alive = 1 - 0.96 * step(q, 1.64, 1.74) + 0.86 * step(q, 1.84, 1.94) - 0.89 * step(q, 2.03, 2.15)
    memorial.children[5].material =
      memorial.children[5].material === bulb ? bulb.clone() : memorial.children[5].material
    memorial.children[5].material.color.set(0xffbc54).multiplyScalar(5 * alive)
    memorial.children[6].material.opacity = 0.58 * alive
    memorial.position.set(-0.28, -0.552, 0)
    memorial.rotation.z = -0.05
    finalDrop.position.y = 2.4 - 5.9 * q * q
    finalDrop.visible = q < 0.681
    let f = max(0, q - 0.63)
    loose.position.y = -0.297 + 0.45 * abs(sin(8 * f)) * exp(-2.55 * f)
    loose.rotation.z = 0.64 * sin(f * 6) * exp(-f)
    look(-0.89 + 0.42 * q, 0.61, 6.33 + 0.31 * q, 0, -0.054, 0, 6.14 + 0.273 * q, 0.012)
  }
}
