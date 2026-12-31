const scene = C.scene,
  O = (k) => D.objects.get(k),
  M = (i) => D.materials.get('Finish' + i)
const { sin, cos, PI, exp } = Math
let seed = 171
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function coat(i, base, rust, scale, cut, rough, depth) {
  const tree = M(i).node_tree,
    n = (t) => tree.nodes.new('ShaderNode' + t),
    b = tree.nodes.get('Principled BSDF')
  function link(a, out, c, input) {
    tree.links.new(a.outputs.get(out), c.inputs.get(input))
  }
  const uv = n('TexCoord'),
    noise = n('TexNoise'),
    chip = n('ValToRGB'),
    bump = n('Bump'),
    shine = n('MapRange')
  link(uv, 'Object', noise, 'Vector')
  noise.inputs.get('Scale').default_value = scale
  noise.inputs.get('Detail').default_value = 7
  noise.inputs.get('Roughness').default_value = 0.69
  let ramp = chip.color_ramp
  let a = ramp.elements[0],
    z = ramp.elements[1]
  a.position = cut - 0.055
  a.color = [...rust, 1]
  z.position = 0.76
  z.color = [...base, 1]
  let mask = ramp.elements.new(cut)
  mask.color = [...rust.map((x) => x * 0.28), 1]
  let edge = ramp.elements.new(cut + 0.016)
  edge.color = [...base.map((x) => x * 0.55), 1]
  link(noise, 'Fac', chip, 'Fac')
  link(chip, 'Color', b, 'Base Color')
  for (let [k, v] of [
    ['From Min', cut],
    ['From Max', 0.64],
    ['To Min', rough + 0.32],
    ['To Max', rough],
  ])
    shine.inputs.get(k).default_value = v
  link(noise, 'Fac', shine, 'Value')
  link(shine, 'Result', b, 'Roughness')
  link(noise, 'Fac', bump, 'Height')
  bump.inputs.get('Strength').default_value = 0.42
  bump.inputs.get('Distance').default_value = depth
  link(bump, 'Normal', b, 'Normal')
}
coat(2, [0.18, 0.265, 0.29], [0.33, 0.076, 0.016], 5, 0.443, 0.226, 0.038)
coat(3, [0.83, 0.394, 0.068], [0.102, 0.05, 0.01], 9, 0.415, 0.203, 0.019)
coat(1, [0.332, 0.077, 0.031], [0.056, 0.017, 0.004], 4, 0.486, 0.315, 0.047)
coat(6, [0.023, 0.155, 0.145], [0.34, 0.095, 0.018], 5, 0.433, 0.277, 0.031)
coat(9, [0.162, 0.135, 0.125], [0.029, 0.012, 0.006], 7, 0.444, 0.178, 0.022)
coat(7, [0.63, 0.005, 0.003], [0.18, 0.042, 0.013], 12, 0.37, 0.238, 0.012)
coat(11, [1, 0.55, 0.018], [0.26, 0.109, 0.022], 17, 0.301, 0.2, 0.004)
coat(18, [0.99, 0.903, 0.74], [0.63, 0.456, 0.25], 138, 0.336, 0.57, 0.004)
function input(i, name, v) {
  M(i).node_tree.nodes.get('Principled BSDF').inputs.get(name).default_value = v
}
input(13, 'Subsurface Weight', 0.17)
input(13, 'Coat Weight', 0.23)
input(13, 'Coat Roughness', 0.27)
input(18, 'Sheen Weight', 0.36)
input(20, 'Emission Strength', 4)
input(4, 'Emission Strength', 5)
input(5, 'Emission Strength', 4)
const bins = {}
function ring(parent, m, x, y, z, r, h, n = 8, axis = 0, taper = 1) {
  let tag = parent + '-' + m
  let d = bins[tag] ?? (bins[tag] = { parent, m, p: [], i: [] }),
    off = d.p.length / 3
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < n; i++) {
      let t = (2 * PI * i) / n,
        w = r * [0.86, 1, taper, taper * 0.83][j],
        a = w * cos(t),
        b = w * sin(t),
        c = h * [-0.5, -0.36, 0.34, 0.5][j]
      d.p.push(x + a, y + (axis ? c : b), z + (axis ? b : c))
      let k = off + j * n + i,
        l = off + j * n + ((i + 1) % n)
      if (j < 3) d.i.push(k, l, l + n, k, l + n, k + n)
      if (i > 0 && i < n - 1) d.i.push(off, off + i + 1, off + i, off + 3 * n, k, l)
    }
  if (axis)
    for (let i = d.i.length - 12 * n + 12; i < d.i.length; i += 3) {
      let t = d.i[i]
      d.i[i] = d.i[i + 1]
      d.i[i + 1] = t
    }
}
for (let g of [2, 3]) {
  for (let j = 0; j < 22; j++) {
    let t = (j * PI) / 11
    ring(g, 10, sin(t) * 0.747, cos(t) * 0.747, 0.084, 0.054, 0.023, 12)
    ring(g, 3, sin(t) * 0.747, cos(t) * 0.747, 0.103, 0.037, 0.043, 6)
  }
  for (let j = 0; j < 6; j++)
    ring(g, 10, 0.203 * sin((j * PI) / 3), 0.203 * cos((j * PI) / 3), 0.271, 0.025, 0.03, 6)
}
for (let s of [-1, 1]) {
  for (let i = 0; i < 4; i++)
    for (let j = -2; j <= 2; j++) {
      let y = i * 1.33 - 1.54,
        t = j * 0.57
      ring(0, 3, 3.84 * s + 0.365 * sin(t), y, -1.71 + 0.365 * cos(t), 0.052, 0.089, 6)
    }
  for (let j = 0; j < 8; j++) {
    let a = (j * PI) / 4
    ring(0, 3, 3.84 * s + 0.594 * sin(a), 0.12 + 0.594 * cos(a), -1.21, 0.047, 0.058, 6)
  }
  for (let j = 0; j < 5; j++) {
    let a = (j + 0.5) * 0.305
    ring(8, 10, s * 0.976 * sin(a), 0.034, 0.035 + 0.81 * cos(a), 0.037, 0.061, 8)
    ring(8, 3, s * 0.976 * sin(a), 0.034, 0.058 + 0.81 * cos(a), 0.026, 0.041, 6)
  }
}
for (let i = -12; i < 12; i++)
  for (let z of [-1.1, 1.1]) {
    ring(1, 10, i * 0.565, -1.619, z, 0.087, 0.013, 14, 1)
    ring(1, 3, i * 0.565, -1.606, z, 0.055, 0.031, 6, 1)
  }
for (let j = 0; j < 9; j++) {
  let t = (j * PI * 2) / 9
  ring(0, 2, 2.9 + 0.241 * cos(t), -0.755, 0.73 + 0.241 * sin(t), 0.046, 0.108, 6, 1)
}
for (let j = 0; j < 9; j++) {
  let u = (j * PI * 2) / 9
  ring(8, 2, 0.143 * cos(u), 0.39 + 0.143 * sin(u), 0.807, 0.013, 0.019, 6)
}
for (let [tag, d] of Object.entries(bins)) {
  let name = 'Hardware' + tag,
    o = D.objects.new(name, D.meshes.new(name))
  scene.collection.objects.link(o)
  await bulk.mesh_upload({
    object: name,
    positions: new Float32Array(d.p),
    face_vertices: new Int32Array(d.i),
    face_sizes: new Int32Array(d.i.length / 3).fill(3),
    smooth: false,
  })
  o.parent = O('Rig' + d.parent)
  o.data.materials.append(M(d.m))
}
const shot = JSON.parse(fs.read('data/set.json'))
function key(o, k, v, f) {
  o[k] = v
  o.keyframe_insert(k, { frame: f })
}
function energy(name, v, size) {
  let l = O(name).data
  l.energy = v
  l.shadow_soft_size = size
}
energy('Edge', 1640, 0.58)
energy('Silk', 844, 1.24)
energy('Fire', 1090, 0.33)
energy('Bounce', 217, 1.8)
O('Silk').data.color = [1, 0.706, 0.49]
O('Edge').data.color = [0.045, 0.75, 1]
let flash = D.lights.new('Arc', 'POINT'),
  o = D.objects.new('Arc', flash)
scene.collection.objects.link(o)
o.location = [2.57, -0.32, 0.84]
flash.color = [1, 0.31, 0.052]
flash.shadow_soft_size = 0.35
for (let j = 0; j < 96; j++) {
  let f = j + 1,
    t = j / 24,
    r = (x, w) => exp(-((t - x) ** 2) / w ** 2)
  for (let g of [2, 3, 8]) {
    let a = shot.groups[g].keys[j],
      mult = g === 2 ? 1.08 : g === 3 ? 1.13 : 1 + 0.036 * r(1.87, 0.16)
    key(
      O('Rig' + g),
      'scale',
      a.s.map((x) => x * mult),
      f,
    )
    if (g === 8)
      key(O('Rig8'), 'location', [a.p[0], a.p[1] + 0.085 * r(1.89, 0.13) + 0.064 * r(2.29, 0.062), a.p[2]], f)
  }
  let shake = 0.019 * r(1.32, 0.106) + 0.034 * r(2.1, 0.106)
  let e = shot.frames[j].eye
  key(scene.camera, 'location', [e[0] + shake * sin(j * 2), e[1] + shake * cos(j * 2.3), e[2]], f)
  key(flash, 'energy', 184 * r(1.33, 0.068) + 67 * r(1.53, 0.23) * (1 + 0.39 * sin(j * 2)), f)
  key(O('Fire').data, 'energy', 940 + 101 * sin(t * 6) + 42 * sin(t * 13), f)
  key(O('Swing').data, 'energy', 147 + 34 * cos(t * 4.5), f)
}
scene.camera.data.dof.aperture_fstop = 0.178
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.cycles.samples = 12
scene.cycles.max_bounces = 4
scene.render.motion_blur_shutter = 0.355
scene.view_settings.exposure = 0.09
scene.frame_set(17)
return { parts: scene.objects.length }
