import * as T from './three.module.js'
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js'
const W = +location.search.slice(3),
  H = (W * 9) / 16,
  R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  scene = new T.Scene(),
  C = new T.PerspectiveCamera(25, 16 / 9, 0.1, 50)
R.setSize(W, H)
document.body.append(R.domElement)
const { sin, cos, sqrt, abs, pow, exp, PI } = Math,
  clamp = (x) => Math.min(1, Math.max(0, x)),
  ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x)),
  v = (...a) => new T.Vector3(...a)
let seed = 843
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function add(p, o, x = 0, y = 0, z = 0) {
  p.add(o)
  o.position.set(x, y, z)
  return o
}
const group = (p, ...a) => add(p, new T.Group(), ...a),
  mat = (color, roughness = 0.36, metalness = 0, m = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...m }),
  mesh = (p, g, m, ...a) => add(p, new T.Mesh(g, m), ...a),
  box = (p, m, x, y, z, w, h, d, r = 0.03) => mesh(p, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z),
  ball = (p, m, x, y, z, a, b = a, c = a) => {
    let o = mesh(p, new T.SphereGeometry(1, 26, 18), m, x, y, z)
    o.scale.set(a, b, c)
    return o
  },
  cyl = (p, m, x, y, z, r, h) => mesh(p, new T.CylinderGeometry(r, r, h, 32), m, x, y, z)
function line(p, m, pts, r) {
  return mesh(p, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => v(...a))), 96, r, 16), m)
}
const dark = mat(0x0b1823),
  ink = mat(0x17090e, 0.29),
  chrome = mat(0xb2c9d7, 0.19, 0.95),
  steel = mat(0x425664, 0.29, 0.74),
  ivory = mat(0xede7d9),
  teal = mat(0x0e505a),
  red = mat(0xa9000b, 0.24),
  lit = (color, k = 3) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) }),
  white = lit(0xbfffff, 5),
  cyan = lit(0x23efbb),
  amber = lit(0xff8033),
  pink = mat(0xff808c, 0.4),
  dot = mat(0x7a4935)
scene.background = new T.Color(0x09212b)
scene.fog = new T.FogExp2(0x172326, 0.051)
// Studio reflection cards in HDR
const a = new Float32Array(512 * 256 * 4)
for (let i = 0; i < 512 * 256; i++) {
  let x = (i % 512) / 512,
    y = (i >> 9) / 256,
    f = (u, b, w, h) => exp(-pow((x - u) / w, 8) - pow((y - b) / h, 8)),
    k =
      4 * f(0.61, 0.69, 0.059, 0.065) +
      7 * f(0.86, 0.6, 0.009, 0.17) +
      5 * f(0.22, 0.59, 0.065, 0.016) +
      2 * f(0.44, 0.35, 0.012, 0.18)
  a.set([0.02 + k * 0.23, 0.024 + k * 0.24, 0.035 + k * 0.27 * 1.08, 1], i * 4)
}
let env = new T.DataTexture(a, 512, 256, T.RGBAFormat, T.FloatType)
env.mapping = T.EquirectangularReflectionMapping
env.needsUpdate = true
scene.environment = env
function light(color, k, ...pos) {
  let o = add(scene, new T.PointLight(color, k), ...pos)
  return o
}
light(0xffdeb4, 28, -3, 4, 4)
light(0x35e0ee, 42, 2.4, 2.7, -2)
light(0xff7027, 13, 4, 0.4, 1)
const pulse = light(0xff0511, 0, -1.2, -0.7, 1.2)
const head = new T.Group()
const noise = new Uint8Array(512 * 512)
for (let i = 0; i < noise.length; i++) noise[i] = rand() * 255
let tex = new T.DataTexture(noise, 512, 512, T.RedFormat)
tex.magFilter = tex.minFilter = T.LinearFilter
tex.needsUpdate = true
const skin = mat(0xe50019, 0.48, 0, { bumpMap: tex, bumpScale: 0.001 })
const shape = new T.CurvePath()
let pt = (x, y) => new T.Vector2((x - 318) / 158, (226 - y) / 158)
for (let a of [
  [318, 70, 220, -16, 65, 39, 37, 201],
  [37, 201, 2, 397, 194, 477, 318, 367],
])
  shape.add(new T.CubicBezierCurve(...[0, 2, 4, 6].map((i) => pt(a[i], a[i + 1]))))
const edges = shape.getPoints(600)
function bounds(x) {
  let q = -(abs(x) < 0.55 ? sqrt(x * x + 0.004 * (1 - ease(abs(x) / 0.55))) : abs(x)),
    top = -2,
    bottom = 2
  for (let i = 1; i < edges.length; i++) {
    let a = edges[i - 1],
      b = edges[i]
    if ((a.x - q) * (b.x - q) > 0) continue
    let y = a.y + ((q - a.x) * (b.y - a.y)) / (b.x - a.x)
    top = Math.max(top, y)
    bottom = Math.min(bottom, y)
  }
  let w = ease(abs(x) / 0.5)
  return [
    top - (1 - w) * 0.031 * (1 - ease(abs(x) / 0.2)),
    bottom + (1 - w) * 0.04 * (1 - ease(abs(x) / 0.2)),
  ]
}
function zAt(x, y, B = bounds(x)) {
  let [u, l] = B,
    mid = (u + l) / 2,
    dy = (y - mid) / ((u - l) * 0.5)
  return (
    0.88 *
    sqrt(Math.max(0, 1 - dy * dy)) *
    pow((u - l) / 2.46, 0.75) *
    (1 - 0.09 * exp(-x * x * 9) * (1 - dy))
  )
}
const geo = new T.PlaneGeometry(1, 1, 180, 120),
  pos = geo.attributes.position,
  edge = -Math.min(...edges.map((p) => p.x)) - 0.00001
for (let i = 0; i <= 180; i++) {
  let x = edge * sin((i / 180 - 0.5) * PI),
    B = bounds(x)
  for (let j = 0; j <= 120; j++) {
    let phi = (PI * j) / 60,
      y = (B[0] + B[1] + (B[0] - B[1]) * cos(phi)) * 0.5
    pos.setXYZ(i + j * 181, x, y, zAt(x, y, B) * (j > 60 ? -1 : 1))
  }
}
geo.computeVertexNormals()
skin.side = T.DoubleSide
mesh(head, geo, skin)
function decal(p, m, x, y, w, h, r, angle = 0, off = 0.012) {
  let g
  // subdivide faces to follow the curved cheek
  g = new RoundedBoxGeometry(w, h, 2 * r, 6, r)
  const P = g.attributes.position
  for (let i = 0; i < P.count; i++) {
    let a = P.getX(i),
      b = P.getY(i),
      X = x + a * cos(angle) - b * sin(angle),
      Y = y + b * cos(angle) + a * sin(angle)
    P.setXYZ(i, X, Y, zAt(X, Y) + off + (P.getZ(i) * 0.009) / r)
  }
  g.computeVertexNormals()
  return mesh(p, g, m)
}
// Local ambient occlusion under the patient and connector
function shade(parent, x, y, z, w, h, opacity) {
  const m = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: { k: { value: opacity } },
    vertexShader:
      'varying vec2 xy;void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 xy;uniform float k;void main(){gl_FragColor=vec4(.001,.001,.003,k*(1.-smoothstep(.4,1.,length(xy))));}',
  })
  return mesh(parent, new T.PlaneGeometry(w, h), m, x, y, z)
}

let eyes = []
for (let s of [-1, 1]) {
  const x = (s * 94) / 158,
    y = 81 / 158
  const eye = group(head, x, y, zAt(x, y) + 0.01)
  eyes.push(eye)
  eye.name = s < 0 ? 'left' : 'right'
  eye.rotation.x = -0.29
  eye.rotation.y = s * 0.08
  box(eye, ink, 0, 0, 0, 0.177, 0.228, 0.043, 0.017)
  ball(eye, lit(0xfff4dc, 1.4), -s * 0.025, 0.045, 0.024, 0.031, 0.031, 0.01)
  decal(head, pink, (s * 122) / 158, 42 / 158, 0.304, 0.101, 0.009)
}
const expression = group(head)
expression.name = 'smile'
const mouth = line(
  expression,
  ink,
  Array.from({ length: 19 }, (_, i) => {
    let x = (i - 9) / 43,
      y = 0.308 + 2.15 * x * x
    return [x, y, zAt(x, y) + 0.012]
  }),
  0.032,
)
for (let s of [-1, 1]) ball(expression, ink, s * 0.209, 0.402, zAt(0.209, 0.402) + 0.012, 0.032)
for (let i = 0; i < 2; i++) {
  let x = 152 / 158,
    y = -58 / 158,
    a = (-41 * PI) / 180 + (i * PI) / 2
  decal(head, ink, x, y, 0.84, 0.288, 0.055, a, 0.021 + i * 0.045)
  decal(head, ivory, x, y, 0.78, 0.23, 0.042, a, 0.043 + i * 0.045)
  for (let s of [-1, 1])
    for (let k = -2; k < 3; k++) {
      let dx = s * (0.263 + k * 0.032),
        dy = k % 2 ? 0 : 0.043
      for (let j of dy ? [-1, 1] : [0]) {
        let X = x + dx * cos(a) - dy * j * sin(a),
          Y = y + dx * sin(a) + dy * j * cos(a)
        ball(head, dot, X, Y, zAt(X, Y) + 0.057 + i * 0.045, 0.012)
      }
    }
}
const target = new T.WebGLRenderTarget(W, H, {
  type: T.HalfFloatType,
  depthTexture: new T.DepthTexture(W, H),
  samples: 4,
})
target.texture.generateMipmaps = true
target.texture.minFilter = T.LinearMipmapLinearFilter
const quad = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
let post = new T.ShaderMaterial({
  uniforms: {
    src: { value: target.texture },
    depth: { value: target.depthTexture },
    focus: { value: 8 },
    tick: { value: 0 },
    fade: { value: 1 },
  },
  vertexShader: 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
uniform sampler2D src,depth;uniform float focus,tick,fade;varying vec2 uv0;
float dist(vec2 u){return 5./(50.-texture2D(depth,u).r*49.9);}
void main(){
 vec2 uv=uv0,q=uv-.5;float z=dist(uv);
 float blur=clamp(abs(1.-focus/z)*.054,0.,.028);
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy+tick,vec2(.06711056,.00583715))));
 vec2 dir=vec2(cos(noise*6.28)*.5625,sin(noise*6.28));
 float lod=clamp(log2(blur*float(textureSize(src,0).y)*.44),0.,4.7);
 vec3 col=textureLod(src,uv,lod).rgb,glow=vec3(0.);float n=1.;
 for(int i=0;i<48;i++){
 dir=mat2(-.73737,1.2008,-.37995,-.73737)*dir;
 float t=(float(i)+.5)/48.;vec2 p=uv+dir*sqrt(t)*blur;
 float w=1.;
 col+=textureLod(src,p,lod).rgb*w;n+=w;
 glow+=max(textureLod(src,uv+dir*t*t*.065,3.5).rgb-1.,0.);
 }
 col=col/n+glow*.004;
 col*=1.02-1.43*dot(q,q);
 col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
 gl_FragColor=vec4(fade*pow(col,vec3(.49))+(noise-.5)*.009,1.);
}`,
})
mesh(quad, new T.PlaneGeometry(2, 2), post)
const peak = (t, w) => exp(-(t * t) / (w * w))
function look(x, y, z, X, Y, Z, f, roll = 0) {
  C.position.set(x, y, z)
  C.lookAt(X, Y, Z)
  C.rotateZ(roll)
  post.uniforms.focus.value = f || C.position.distanceTo(v(X, Y, Z))
}
function finish(t, fade = 1) {
  post.uniforms.fade.value = fade
  post.uniforms.tick.value = t
  R.setRenderTarget(target)
  R.render(scene, C)
  R.setRenderTarget(null)
  R.render(quad, cam)
  return R.domElement.toDataURL('image/jpeg', 0.986)
}
const { max, min, floor } = Math,
  frac = (x) => x - floor(x),
  step = (t, a, b) => ease((t - a) / (b - a))
const metal = mat(0x514444, 0.43, 0.73),
  carbon = mat(0x17191a, 0.5, 0.38),
  brass = mat(0xda8537, 0.27, 0.73),
  rust = mat(0x884227, 0.57, 0.67),
  gold = mat(0xffae12, 0.3, 0.32),
  navy = mat(0x213841, 0.43, 0.48),
  glove = mat(0xd7974c, 0.57),
  blood = mat(0x990012, 0.39, 0, { envMapIntensity: 0.12 }),
  ruby = mat(0xe90115, 0.17),
  mint = lit(0x42ffb3, 3),
  stopRed = lit(0xff1802, 4),
  bulb = lit(0xffbd66, 6),
  haze = lit(0x66e4dd, 2)
let pat = document.createElement('canvas')
pat.width = pat.height = 768
let ctx = pat.getContext('2d')
ctx.fillStyle = '#b8b3a9'
ctx.fillRect(0, 0, 768, 768)
for (let i = 0; i < 27000; i++) {
  let x = rand() * 768,
    y = rand() * 768,
    r = rand() ** 5 * 13 + 1
  ctx.fillStyle = rand() > 0.5 ? '#3421171c' : '#fff5cf18'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, PI * 2)
  ctx.fill()
  if (i % 9 == 0) {
    ctx.fillStyle = '#160c0640'
    ctx.fillRect(x, y, rand() * 0.93, rand() ** 5 * 102)
  }
}
let wear = new T.CanvasTexture(pat)
wear.wrapS = wear.wrapT = T.RepeatWrapping
for (let m of [metal, rust, steel, brass, navy, carbon, teal]) {
  m.map = wear
  m.bumpMap = wear
  m.bumpScale = 0.009
  m.roughnessMap = wear
}
let planeGeo = new T.PlaneGeometry(),
  cubeGeo = new T.BoxGeometry(),
  boltGeo = new T.CylinderGeometry(1, 1, 1, 6)
function block(p, m, x, y, z, w, h, d) {
  let o = mesh(p, cubeGeo, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function disk(p, m, x, y, z, r, d) {
  let o = cyl(p, m, x, y, z, r, d)
  o.rotation.x = PI / 2
  return o
}
function hoop(p, m, x, y, z, r, d) {
  return mesh(p, new T.TorusGeometry(r, d, 10, 64), m, x, y, z)
}
function rivet(p, x, y, z, r = 0.06, m = chrome) {
  let o = mesh(p, boltGeo, m, x, y, z)
  o.rotation.x = PI / 2
  o.scale.set(r, r * 0.7, r)
  return o
}
function studs(p, x, y, z, r, n, s) {
  for (let i = 0; i < n; i++) rivet(p, x + r * sin((i * 2 * PI) / n), y + r * cos((i * 2 * PI) / n), z, s)
}
function chevron(p, x, y, z, w, h) {
  block(p, carbon, x, y, z, w, h, 0.061)
  for (let j = -w * 0.5 + h * 0.45; j <= w * 0.5 - h * 0.45; j += h * 1.15) {
    const bar = block(p, gold, x + j, y, z + 0.033, h * 0.37, h * 0.995, 0.014)
    bar.geometry = cubeGeo.clone()
    bar.geometry.applyMatrix4(new T.Matrix4().makeShear(0, 0, 1.38, 0, 0, 0))
  }
}
function wheel(p, x, y, z, r, blade = false) {
  const g = group(p, x, y, z)
  g.scale.setScalar(r)
  let m = blade ? chrome : steel
  disk(g, m, 0, 0, 0, 0.83, 0.16)
  disk(g, blade ? steel : carbon, 0, 0, 0.077, 0.65, 0.06)
  hoop(g, m, 0, 0, 0.124, 0.58, 0.03)
  for (let i = 0; i < 22; i++) {
    let k = (i * PI) / 11
    let tooth = block(g, m, 0.86 * sin(k), 0.86 * cos(k), 0, 0.143, 0.24, 0.15)
    tooth.rotation.z = -k + (blade ? 0.56 : 0)
  }
  for (let i = 0; i < 6; i++) {
    let k = (i * PI) / 3
    block(g, m, 0.42 * sin(k), 0.42 * cos(k), 0.138, 0.12, 0.45, 0.072).rotation.z = -k
  }
  disk(g, brass, 0, 0, 0.2, 0.246, 0.14)
  rivet(g, 0, 0, 0.27, 0.148, steel)
  return g
}
function valve(p, x, y, z, r) {
  let o = group(p, x, y, z)
  o.scale.setScalar(r)
  hoop(o, red, 0, 0, 0, 1, 0.095)
  for (let j = 0; j < 3; j++) block(o, red, 0, 0, 0, 0.098, 2, 0.081).rotation.z = (j * PI) / 3
  disk(o, brass, 0, 0, 0, 0.23, 0.2)
  rivet(o, 0, 0, 0.1, 0.13)
  return o
}
const canvas = document.createElement('canvas')
canvas.width = canvas.height = 128
let brush = canvas.getContext('2d'),
  grad = brush.createRadialGradient(64, 64, 0, 64, 64, 64)
for (let [t, a] of [
  [0, 1],
  [0.17, 0.63],
  [0.56, 0.16],
  [1, 0],
])
  grad.addColorStop(t, 'rgba(255,255,255,' + a + ')')
brush.fillStyle = grad
brush.fillRect(0, 0, 128, 128)
let sprite = new T.CanvasTexture(canvas)
function glow(p, x, y, z, color, w, alpha = 0.44) {
  let o = add(
    p,
    new T.Sprite(
      new T.SpriteMaterial({
        color,
        map: sprite,
        transparent: true,
        opacity: alpha,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
    x,
    y,
    z,
  )
  o.scale.set(w, w, 1)
  return o
}
function signal(p, x, y, z, s = 1) {
  let g = group(p, x, y, z)
  g.scale.setScalar(s)
  cyl(g, steel, 0, 0, 0, 0.236, 0.12)
  ball(g, stopRed, 0, 0.126, 0, 0.157, 0.244, 0.157)
  cyl(g, metal, 0, 0.365, 0, 0.157, 0.045)
  let b = glow(g, 0, 0.19, 0.18, 0xff2101, 1.87, 0.81)
  return b
}
function hat(p, frank) {
  let h = group(p, 0, 1.02, 0)
  mesh(h, new T.SphereGeometry(1, 40, 20, 0, PI * 2, 0, PI / 2), frank ? gold : teal).scale.set(
    0.96,
    0.78,
    0.75,
  )
  ball(h, frank ? gold : steel, 0, 0.026, 0.035, 1.14, 0.13, 0.92)
  mesh(h, new T.SphereGeometry(1, 28, 16, 0, PI * 2, 0, PI / 2), frank ? red : dark, 0, 0.035, 0).scale.set(
    0.156,
    0.776,
    0.763,
  )
  disk(h, carbon, 0, 0.39, 0.713, 0.214, 0.087)
  disk(h, brass, 0, 0.39, 0.77, 0.169, 0.058)
  disk(h, frank ? bulb : white, 0, 0.39, 0.816, 0.125, 0.046)
  glow(h, 0, 0.39, 0.87, frank ? 0xff9605 : 0x63d7f7, 0.73, 0.49)
  return h
}
function makeActor(p, frank = true, ceo = false) {
  const base = group(p),
    body = add(base, head.clone()),
    hands = [],
    legs = [],
    eyes = ['left', 'right'].map((id) => body.getObjectByName(id))
  const smile = body.getObjectByName('smile'),
    mouth = ball(body, ink, 0, 0.298, zAt(0, 0.298) + 0.028, 0.128, 0.157, 0.042)
  let lid
  if (!ceo) lid = hat(body, frank)
  else {
    lid = group(body, 0, 1.07, 0)
    cyl(lid, brass, 0, 0.12, 0, 0.78, 0.28)
    for (let i = 0; i < 9; i++) {
      let k = (i * PI * 2) / 9
      mesh(lid, new T.ConeGeometry(0.276, 0.57, 4), gold, 0.59 * cos(k), 0.44, 0.59 * sin(k))
      ball(lid, brass, 0.59 * cos(k), 0.74, 0.59 * sin(k), 0.06)
    }
    for (let s of [-1, 1]) box(body, ivory, s * 0.235, 0.014, 0.863, 0.43, 0.265, 0.052).rotation.z = s * 0.42
    box(body, carbon, 0, -0.377, 0.872, 0.246, 0.709, 0.079, 0.052)
    for (let j = 0; j < 3; j++)
      block(body, gold, 0, -0.18 - j * 0.18, 0.915, 0.24, 0.058, 0.01).rotation.z = 0.38
    hoop(body, brass, 0.59, 0.52, 0.98, 0.26, 0.029)
    line(
      body,
      brass,
      [
        [0.84, 0.5, 0.92],
        [1.21, 0.24, 0.855],
        [1.42, -0.44, 0.61],
        [1.5, -0.7, 0.5],
      ],
      0.017,
    )
  }
  for (let s of [-1, 1]) {
    let arm = group(base, s * 1.52, 0.05, 0)
    hands.push(arm)
    line(
      arm,
      ink,
      [
        [0, 0, 0],
        [s * 0.43, -0.14, 0],
        [s * 0.56, -0.48, 0.17],
      ],
      0.107,
    )
    let fist = group(arm, 0.57 * s, -0.48, 0.17)
    ball(fist, frank ? glove : ivory, 0, -0.09, 0, 0.279, 0.26, 0.25)
    ball(fist, frank ? glove : ivory, -s * 0.19, -0.02, 0.146, 0.134, 0.169, 0.138)
    cyl(fist, steel, 0, 0.11, 0, 0.206, 0.13)
    let leg = group(base, s * 0.76, -0.91, 0)
    legs.push(leg)
    cyl(leg, ink, 0, -0.26, 0, 0.127, 0.58)
    ball(leg, carbon, s * 0.053, -0.551, 0.07, 0.345, 0.183, 0.414)
    cyl(leg, steel, 0, -0.43, 0, 0.199, 0.14)
  }
  let sh = shade(base, 0, -1.63, 0, 4.76, 1.82, 0.89)
  sh.rotation.x = -PI / 2
  function act(t, e = 0, walk = 0, tilt = 0) {
    let hop = abs(sin(t * 8)) * walk
    body.position.y = hop * 0.104 + 0.024 * sin(t * 5)
    body.rotation.z = tilt + 0.034 * sin(t * 6)
    body.scale.y = 1 + 0.015 * sin(t * 7) + hop * 0.049
    lid.rotation.z = -0.084 + sin(t * 7) * 0.034 + e * 0.15
    lid.position.y = 1.04 + e * 0.25 + 0.052 * hop
    mouth.visible = e > 0.4
    smile.visible = !mouth.visible
    for (let i = 0; i < 2; i++) {
      let s = i * 2 - 1
      eyes[i].scale.set(1 + e * 0.37, (1 + e * 0.61) * (1 - 0.9 * peak(frac(t * 0.58) - 0.42, 0.032)), 1)
      hands[i].rotation.z = s * (0.26 * sin(t * 8) * walk + e * (1.95 + sin(t * 23 + i) * 0.38))
      legs[i].rotation.x = s * 0.83 * walk * sin(t * 8)
    }
  }
  return { base, body, lid, hands, legs, act, sh, mouth, smile }
}
