const set = group(scene),
  gearA = wheel(scene, -2.19, 1.7, -3.23, 2.01),
  gearB = wheel(scene, 1.13, 1.36, -3.15, 1.46)
const Frank = makeActor(scene),
  eyeL = Frank.body.getObjectByName('left'),
  eyeR = Frank.body.getObjectByName('right')
const car = group(scene),
  lamp = group(scene, 0, 3.82, -0.5),
  lampHead = group(lamp, 0, -2.13, 0)
let floorY = -1.62
const spruce = mat(0x184648, 0.42, 0.47),
  rimLight = lit(0x56f7ed, 4.5),
  furnace = lit(0xff781d, 6)
function postPipe(x, z, r) {
  cyl(set, rust, x, 0, z, r, 12)
  for (let k = 0; k < 4; k++) {
    let y = k * 1.33 - 1.54
    cyl(set, steel, x, y, z, r + 0.085, 0.162)
    cyl(set, brass, x, y + 0.109, z, r + 0.02, 0.047)
  }
}
for (let i = -7; i <= 7; i++) {
  let x = i * 1.13
  box(set, navy, x, 0.2, -6.56, 1.12, 11, 0.49, 0.095)
  postPipe(x - 0.38, -5.85, 0.175)
  for (let j = 0; j < 9; j++)
    block(set, i % 3 ? furnace : rimLight, x + 0.18, j * 0.207 + 0.51, -6.239, 0.44, 0.087, 0.1)
}
for (let s of [-1, 1]) {
  let x = 3.84 * s
  postPipe(x, -1.71, 0.29)
  line(
    set,
    spruce,
    [
      [x, -2.1, -1.78],
      [x * 0.62, -0.3, -1.84],
      [x * 0.56, -0.21, -1.85],
      [x * 0.53, 3.51, -1.91],
    ],
    0.14,
  )
  valve(set, x, 0.12, -1.27, 0.66)
  for (let i = 0; i < 11; i++) {
    let o = hoop(set, brass, x * 0.72, 3.7 - i * 0.31, -1.28, 0.143, 0.041)
    o.scale.y = 1.37
    o.rotation.y = i % 2 ? 1.21 : 0.12
  }
}
const vent = group(set, 2.9, -1.54, 0.73)
cyl(vent, metal, 0, 0.407, 0, 0.213, 0.824)
for (let j = 0; j < 4; j++) cyl(vent, brass, 0, j * 0.208 + 0.15, 0, 0.247, 0.065)
let spout = group(vent, 0, 0.82, 0)
spout.rotation.z = 0.71
cyl(spout, steel, 0, 0.095, 0, 0.204, 0.36)
cyl(spout, brass, 0, 0.269, 0, 0.237, 0.076)
cyl(spout, carbon, 0, 0.312, 0, 0.194, 0.013)
for (let i = -13; i < 12; i++) {
  box(car, i % 3 ? metal : spruce, i * 0.565, floorY - 0.11, 0, 0.544, 0.21, 2.57, 0.053)
  for (let z of [-1.1, 1.1]) cyl(car, chrome, i * 0.565, floorY - 0.006, z, 0.042, 0.025)
}
box(set, carbon, 0, -2.27, 0, 13, 1, 2.64)
for (let i = -10; i <= 10; i++) {
  disk(set, steel, i * 0.554, -1.991, 1.36, 0.233, 0.104)
  rivet(set, i * 0.554, -1.991, 1.448, 0.136, brass)
}
chevron(set, 0, -2.385, 1.34, 12, 0.26)
cyl(lamp, carbon, 0, -1, 0, 0.029, 2.05)
mesh(lampHead, new T.CylinderGeometry(0.126, 0.55, 0.295, 36), spruce)
cyl(lampHead, brass, 0, -0.131, 0, 0.556, 0.036)
cyl(lampHead, bulb, 0, -0.16, 0, 0.537, 0.03)
ball(lampHead, bulb, 0, -0.156, 0, 0.193, 0.144, 0.193)
for (let s of [-1, 1]) {
  let foot = Frank.legs[s === 1 ? 1 : 0]
  box(foot, metal, s * 0.056, -0.685, 0.071, 0.667, 0.093, 0.769, 0.042)
  box(foot, brass, 0, -0.43, 0.183, 0.152, 0.133, 0.06)
}
const matte = mat(0x273338, 0.56, 0.7)
for (let s of [-1, 1]) {
  let x = 3.34 * s
  cyl(set, matte, x, 0.06, 2.42, 0.274, 9)
  for (let i = 0; i < 3; i++) cyl(set, rust, x, i * 1.66 - 1, 2.42, 0.351, 0.18)
}
const bulbs = scene.children.filter((o) => o.isLight)
bulbs[0].position.set(-3, 4, 2.8)
bulbs[0].intensity = 28
bulbs[1].position.set(2.3, 2.65, -2.05)
bulbs[1].intensity = 48
bulbs[2].position.set(-2.6, 1.32, -2.12)
bulbs[2].intensity = 26
let key = bulbs[0]
R.shadowMap.enabled = true
R.shadowMap.type = T.PCFShadowMap
key.castShadow = true
key.shadow.mapSize.set(1024, 1024)
key.shadow.bias = -0.0006
key.shadow.normalBias = 0.016
scene.traverse((o) => {
  if (o.isMesh && !o.material.transparent) {
    o.castShadow = true
    o.receiveShadow = true
  }
})
let amberKey = light(0xffb452, 0, 0, 0, 0)
light(0xffdfcb, 10, 1, 0.65, 3.85)
const pose = (t) => {
  let startled = step(t, 1.41, 1.57) - step(t, 1.88, 2.16),
    duck = step(t, 1.89, 2.13) - step(t, 2.56, 2.91),
    blink = peak(t - 0.69, 0.065) + peak(t - 2.2, 0.156) + peak(t - 3.45, 0.062)
  let phase = 7.03 * t,
    walk = 1 - step(t, 1.23, 1.56) + step(t, 2.69, 3.04),
    hop = walk * abs(sin(phase)),
    lift = peak(t - 1.71, 0.167)
  let x = -1.35 + 0.723 * t - 0.28 * startled - 0.35 * duck
  Frank.base.position.set(x, -0.315 + 0.4 * lift, 0)
  Frank.base.scale.setScalar(0.796)
  Frank.body.position.y = 0.115 * hop - 0.47 * duck + 0.026 * sin(t * 6)
  Frank.body.rotation.set(
    0.22 * duck,
    -0.19 + 0.48 * step(t, 0.44, 1.35) - 0.56 * startled + 0.08 * walk * sin(phase),
    -0.09 * walk * sin(phase) + 0.25 * startled - 0.158 * duck,
  )
  Frank.body.scale.set(
    1 + 0.16 * duck - 0.055 * lift,
    1 - 0.32 * duck + 0.095 * lift + 0.029 * hop,
    1 + 0.14 * duck,
  )
  Frank.lid.position.y =
    1.04 + 0.096 * abs(sin(phase - 0.68)) * walk + 0.37 * peak(t - 1.86, 0.18) - 0.14 * duck
  Frank.lid.rotation.z = -0.1 + 0.079 * sin(phase - 0.6) + 0.229 * startled
  Frank.smile.visible = Frank.mouth.visible = true
  Frank.smile.scale.setScalar(1 - 0.9999 * startled)
  Frank.mouth.scale.set(0.128, 0.157, 0.042).multiplyScalar(0.0001 + 0.9999 * startled)
  for (let i = 0; i < 2; i++) {
    let s = 2 * i - 1,
      eye = i ? eyeR : eyeL
    eye.scale.set(1 + startled * 0.32, (1 + startled * 0.65) * (1 - 0.93 * blink), 1)
    Frank.hands[i].rotation.z = s * (0.22 + 0.4 * walk * sin(phase + i * PI) + startled * 1.95 + 1.46 * duck)
    Frank.hands[i].rotation.x = 0.36 * walk * sin(phase + i * PI)
    Frank.legs[i].rotation.z = s * 0.38 * duck + 0.51 * walk * sin(phase)
    Frank.legs[i].rotation.x = 0.48 * s * walk * sin(phase)
    Frank.legs[i].position.y = -0.91 + 0.128 * walk * max(0, s * cos(phase))
  }
  gearA.rotation.z = 0.6 * t
  gearB.rotation.z = -0.83 * t
  lamp.rotation.z = 0.96 * sin(t * 1.51 - 1.46)
  car.position.x = -frac(t * 2.83) * 0.565
  let lp = lampHead.getWorldPosition(v())
  amberKey.position.copy(lp).y -= 0.36
  amberKey.intensity = 2.22
  let aim = v(-0.81 + 0.538 * t, 0.048 + 0.094 * lift - 0.147 * duck, 0)
  look(-2.21 + t * 0.967, 1.018 - 0.24 * t, 10.1 - 1.63 * sin(t * 0.788), ...aim.toArray(), 0)
  post.uniforms.focus.value = C.position.distanceTo(aim) - 0.62
  scene.updateMatrixWorld(true)
  C.updateMatrixWorld()
  return {
    aim: aim.toArray(),
    eye: C.position.toArray(),
    focus: post.uniforms.focus.value,
    lamp: amberKey.position.toArray(),
  }
}
window.frame = (t) => {
  pose(t)
  return finish(t)
}
window.pack = () => {
  pose(0)
  let groups = [],
    materials = [],
    parts = [],
    geoms = [],
    roots = [
      set,
      car,
      gearA,
      gearB,
      lamp,
      Frank.body,
      eyeL,
      eyeR,
      Frank.lid,
      ...Frank.hands,
      ...Frank.legs,
      Frank.smile,
      Frank.mouth,
    ]
  for (let r of roots) groups.push({ keys: [] })
  scene.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return
    let r = o
    while (r && !roots.includes(r)) r = r.parent
    if (!r) return
    let g = roots.indexOf(r),
      m = materials.indexOf(o.material)
    if (m < 0) m = materials.push(o.material) - 1
    let relative = r.matrixWorld.clone().invert().multiply(o.matrixWorld)
    let mesh = o.geometry.clone().applyMatrix4(relative)
    let d = parts.find((b) => b.g == g && b.m == m)
    if (!d) {
      d = { g, m, P: [], N: [], I: [] }
      parts.push(d)
    }
    let offset = d.P.length / 3
    for (let k of mesh.attributes.position.array) d.P.push(k)
    for (let k of mesh.attributes.normal.array) d.N.push(k)
    let arr = mesh.index?.array || Array.from({ length: mesh.attributes.position.count }, (_, i) => i)
    for (let i = 0; i < arr.length; i += 3) {
      let [a, b, c] = [arr[i], arr[i + 1], arr[i + 2]].map((q) =>
        v().fromBufferAttribute(mesh.attributes.position, q),
      )
      if (b.sub(a).cross(c.sub(a)).lengthSq() < 1e-20) continue
      d.I.push(arr[i] + offset, arr[i + 1] + offset, arr[i + 2] + offset)
    }
  })
  const frames = []
  for (let j = 0; j < 96; j++) {
    let f = pose(j / 24)
    f.cam = [...C.position.toArray(), ...C.quaternion.toArray(), f.focus]
    frames.push(f)
    roots.forEach((r, i) => {
      let p = v(),
        q = new T.Quaternion(),
        s = v()
      r.matrixWorld.decompose(p, q, s)
      groups[i].keys.push({
        p: p.toArray(),
        q: q.toArray(),
        s: s.toArray(),
        mat: r.matrixWorld.elements.slice(),
      })
    })
  }
  return {
    groups,
    parts,
    frames,
    materials: materials.map((m) => ({
      color: m.color.toArray(),
      rough: m.roughness || 0.45,
      metal: m.metalness || 0,
      emit: m.isMeshBasicMaterial ? 1 : 0,
      skin: m === skin,
      grain: m.map === wear,
    })),
  }
}
