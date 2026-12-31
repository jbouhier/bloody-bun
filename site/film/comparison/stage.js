const shot = JSON.parse(fs.read('data/set.json'))
const scene = C.scene
for (const obj of [...scene.objects]) D.objects.remove(obj, { do_unlink: true })
function object(name, data) {
  const o = D.objects.new(name, data)
  scene.collection.objects.link(o)
  o.rotation_mode = 'QUATERNION'
  return o
}
let mats = shot.materials.map((m, i) => {
  const a = D.materials.new('Finish' + i)
  a.use_nodes = true
  let n = a.node_tree.nodes,
    b = n.get('Principled BSDF')
  function input(key, v) {
    b.inputs.get(key).default_value = v
  }
  input('Base Color', [...m.color.map((x) => Math.min(1, x)), 1])
  input('Metallic', m.metal)
  input('Roughness', m.rough)
  if (m.emit) {
    input('Emission Color', [...m.color, 1])
    input('Emission Strength', 1.8)
  }
  if (m.skin) {
    input('Subsurface Weight', 0.105)
    input('Subsurface Scale', 0.075)
    input('Coat Weight', 0.12)
  }
  if (m.grain || m.skin) {
    const noise = n.new('ShaderNodeTexNoise'),
      bump = n.new('ShaderNodeBump')
    noise.inputs.get('Scale').default_value = m.skin ? 177 : 64
    noise.inputs.get('Detail').default_value = 4
    bump.inputs.get('Strength').default_value = m.skin ? 0.16 : 0.39
    bump.inputs.get('Distance').default_value = m.skin ? 0.004 : 0.026
    a.node_tree.links.new(noise.outputs.get('Fac'), bump.inputs.get('Height'))
    a.node_tree.links.new(bump.outputs.get('Normal'), b.inputs.get('Normal'))
  }
  return a
})
const nodes = shot.groups.map((g, i) => object('Rig' + i, null))
function read(name, type) {
  let a = fs.read_bytes('data/' + name)
  return new type(a.buffer, a.byteOffset, a.byteLength / 4)
}
for (let i = 0; i < shot.parts.length; i++) {
  let d = shot.parts[i],
    name = 'Part' + i
  let o = object(name, D.meshes.new(name))
  let positions = read(i + 'P', Float32Array),
    face_vertices = read(i + 'I', Int32Array)
  await bulk.mesh_upload({
    object: name,
    positions,
    face_vertices,
    face_sizes: new Int32Array(face_vertices.length / 3).fill(3),
    smooth: true,
  })
  o.parent = nodes[d.g]
  o.data.materials.append(mats[d.m])
}
let cam = object('Lens', D.cameras.new('Lens'))
scene.camera = cam
cam.data.lens = 45.105
cam.data.dof.use_dof = true
cam.data.dof.aperture_fstop = 0.23
let world = D.worlds.new('Blue')
scene.world = world
world.color = [0.026, 0.04, 0.063]
function light(name, p, c, power, size) {
  let l = object(name, D.lights.new(name, 'POINT'))
  l.location = p
  l.data.color = c
  l.data.energy = power
  l.data.shadow_soft_size = size
  return l
}
light('Silk', [-3, 4, 2.8], [1, 0.68, 0.4], 1130, 1.41)
light('Edge', [2.3, 2.65, -2.05], [0.04, 0.85, 1], 2110, 0.9)
light('Fire', [-2.6, 1.32, -2.12], [1, 0.19, 0.027], 1360, 0.45)
light('Bounce', [1, 0.65, 3.85], [1, 0.79, 0.69], 322, 1.52)
let lamp = light('Swing', [0, 2, 0], [1, 0.5, 0.1], 97, 0.24)
function key(o, k, value, frame) {
  o[k] = value
  o.keyframe_insert(k, { frame })
}
function turn(o, q, f) {
  key(o, 'rotation_quaternion', [q[3], q[0], q[1], q[2]], f)
}
for (let i = 0; i < 96; i++) {
  let f = i + 1,
    a = shot.frames[i]
  key(cam, 'location', a.eye, f)
  turn(cam, a.cam.slice(3), f)
  key(cam.data.dof, 'focus_distance', a.focus, f)
  key(lamp, 'location', a.lamp, f)
  for (let j = 1; j < nodes.length; j++) {
    let o = nodes[j],
      k = shot.groups[j].keys[i]
    key(o, 'location', k.p, f)
    turn(o, k.q, f)
    key(o, 'scale', k.s, f)
  }
}
scene.frame_start = 1
scene.frame_end = 96
scene.render.fps = 24
scene.render.engine = 'CYCLES'
scene.cycles.samples = 6
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = true
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.render.use_motion_blur = true
scene.render.motion_blur_shutter = 0.32
scene.render.use_persistent_data = true
scene.view_settings.exposure = -0.18
scene.frame_set(42)
return { objects: scene.objects.length }
