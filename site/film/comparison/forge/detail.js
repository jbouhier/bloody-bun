const O = (k) => D.objects.get(k),
  M = (i) => D.materials.get('Finish' + i)
const scene = C.scene
function pipe(name, pts, w, m) {
  let data = D.curves.new(name, 'CURVE')
  data.dimensions = '3D'
  data.bevel_depth = w
  data.bevel_resolution = 4
  let o = D.objects.new(name, data)
  scene.collection.objects.link(o)
  data.materials.append(M(m))
  let sp = data.splines.new('BEZIER')
  sp.bezier_points.add(pts.length - 1)
  for (let i = 0; i < pts.length; i++) {
    let p = sp.bezier_points[i]
    p.co = pts[i]
    p.handle_left_type = 'AUTO'
    p.handle_right_type = 'AUTO'
  }
}
for (let s of [-1, 1])
  for (let i = 0; i < 3; i++) {
    let z = -0.55 - i * 0.25
    pipe(
      'Hose' + s + '.' + i,
      [
        [s * 4.9, 3.4, z],
        [s * 3.48, 2.07 + i * 0.255, z],
        [s * 2.77, 1.58 + 0.17 * i + 0.14 * s, z],
        [s * 2.1, 1.77 + 0.32 * i + 0.12 * s, z],
        [s * 1.32, 3.07, z - 0.37],
      ],
      0.084 - i * 0.023,
      i === 1 ? 1 : 10,
    )
  }
pipe(
  'Vent foot',
  [
    [2.9, -1.43, 0.73],
    [2.9, -1.66, 0.73],
  ],
  0.235,
  10,
)
pipe(
  'Oil return',
  [
    [2.9, -1.38, 0.66],
    [3.09, -1.26, 0.61],
    [3.47, -1.42, 0.48],
    [3.77, -0.44, 0.18],
    [4.2, -0.2, -0.9],
  ],
  0.087,
  10,
)
let car = O('Rig1')
for (let o of [...scene.objects])
  if (o.parent === car) {
    let twin = o.copy()
    scene.collection.objects.link(twin)
    twin.location = [14.125, 0, 0]
  }
for (let f = 1; f <= 96; f++) {
  car.location = [(-(f - 1) * 2.83 * 0.565) / 24, 0, 0]
  car.keyframe_insert('location', { frame: f })
}
scene.frame_set(12)
return scene.objects.length
