import { RoundedBoxGeometry } from './RoundedBoxGeometry.js'
import * as T from './three.module.js'

const W = +location.search.slice(3),
  H = (W * 9) / 16,
  R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
  scene = new T.Scene(),
  C = new T.PerspectiveCamera(25, 16 / 9, 0.1, 50)
R.setSize(W, H)
document.body.append(R.domElement)
const { sin, cos, sqrt, abs, pow, exp, PI } = Math,
  clamp = (x) => Math.min(1, Math.max(0, x)),
  ease = (value) => {
    const x = clamp(value)
    return x * x * (3 - 2 * x)
  },
  v = (...a) => new T.Vector3(...a)
let seed = 843
const rand = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
function add(p, o, x = 0, y = 0, z = 0) {
  p.add(o)
  o.position.set(x, y, z)
  return o
}
const group = (p, ...a) => add(p, new T.Group(), ...a),
  mat = (color, roughness = 0.36, metalness = 0, m = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...m }),
  mesh = (p, g, m, ...a) => add(p, new T.Mesh(g, m), ...a),
  box = (p, m, x, y, z, w, h, d, r = 0.03) =>
    mesh(p, new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z),
  ball = (p, m, x, y, z, a, b = a, c = a) => {
    const o = mesh(p, new T.SphereGeometry(1, 48, 32), m, x, y, z)
    o.scale.set(a, b, c)
    return o
  },
  cyl = (p, m, x, y, z, r, h) => mesh(p, new T.CylinderGeometry(r, r, h, 64), m, x, y, z)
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
scene.background = new T.Color(0x05121c)
scene.fog = new T.FogExp2(0x031923, 0.016)
// Studio reflection cards in HDR
const a = new Float32Array(512 * 256 * 4)
for (let i = 0; i < 512 * 256; i++) {
  const x = (i % 512) / 512,
    y = (i >> 9) / 256,
    f = (u, b, w, h) => exp(-pow((x - u) / w, 8) - pow((y - b) / h, 8)),
    k =
      4 * f(0.61, 0.69, 0.059, 0.065) +
      7 * f(0.86, 0.6, 0.009, 0.17) +
      5 * f(0.22, 0.59, 0.065, 0.016) +
      2 * f(0.44, 0.35, 0.012, 0.18)
  a.set([0.07 + k * 0.8, 0.08 + k, 0.12 + k * 1.08, 1], i * 4)
}
const env = new T.DataTexture(a, 512, 256, T.RGBAFormat, T.FloatType)
env.mapping = T.EquirectangularReflectionMapping
env.needsUpdate = true
scene.environment = env
function light(color, k, ...pos) {
  const o = add(scene, new T.PointLight(color, k), ...pos)
  return o
}
light(0xffe0c6, 25, -3, 4, 4)
light(0x69faff, 32, 1.4, 2.6, -2)
light(0x84cfff, 8, 4, 0.4, 1)
const pulse = light(0xff0511, 0, -1.2, -0.7, 1.2)
// enamel operating theatre, surgical lamp and monitor
box(scene, dark, 0, 0, -5.15, 18, 12, 0.08)
for (let i = -8; i <= 8; i++)
  for (let j = -4; j <= 5; j++)
    box(scene, mat(0x092532, 0.29), i * 1.1, j * 1.1, -5, 1.09, 1.09, 0.12)
for (let i = -5; i < 6; i += 2) {
  cyl(scene, steel, i, 0, -4.6, 0.045, 11)
  box(scene, white, i + 0.3, 2, -4.4, 0.045, 4, 0.04)
}
const lamp = group(scene, 0.7, 3.15, -2.7)
lamp.rotation.x = 0.97
for (const [m, r, b] of [
  [chrome, 1.86, 0.1],
  [dark, 1.7, 0.14],
  [white, 1.5, 0.07],
  [chrome, 0.54, 0.11],
])
  mesh(lamp, new T.TorusGeometry(r, b, 22, 120), m)
for (let j = 0; j < 20; j++) {
  const x = cos((j * PI) / 10) * 1.14,
    y = sin((j * PI) / 10) * 1.14
  ball(lamp, steel, x, y, 0, 0.27, 0.27, 0.15)
  ball(lamp, white, x, y, 0.12, 0.19, 0.19, 0.09)
}
const screen = group(scene, 3.92, 1, -2.15)
screen.rotation.y = -0.32
box(screen, dark, 0, 0, 0, 2.5, 1.75, 0.42, 0.18)
box(screen, steel, 0, 0, 0.19, 2.35, 1.59, 0.11, 0.08)
box(screen, mat(0x011819), 0, 0.08, 0.25, 2.15, 1.16, 0.05)
for (let i = 0; i < 6; i++)
  box(
    screen,
    i === 0 ? amber : i === 1 ? cyan : dark,
    -0.92 + i * 0.23,
    -0.62,
    0.26,
    0.14,
    0.055,
    0.03,
  )
const ecg = group(screen, 0, 0.09, 0.3)
for (let i = 0; i < 190; i++) box(ecg, cyan, -1 + i / 95, 0, 0, 0.014, 0.022, 0.012, 0.004)
for (let i = 0; i < 52; i++)
  ball(
    scene,
    [cyan, white, amber][i % 3],
    rand() * 12 - 6,
    rand() * 4 - 2,
    -4,
    0.015 + rand() * 0.035,
  )
// tilted padded gurney
const bed = group(scene, 0.57, -0.69, -0.99)
bed.rotation.x = -0.38
box(bed, dark, 0, -0.58, 0, 4.96, 3.6, 0.57, 0.28)
box(bed, teal, 0, -0.62, 0.23, 4.68, 3.55, 0.61, 0.3)
for (const s of [-1, 1]) {
  line(
    bed,
    chrome,
    [
      [2.48 * s, -3, 0.65],
      [2.48 * s, -0.08, 0.65],
      [2.43 * s, 0.53, 0.59],
      [2.22 * s, 0.68, 0.28],
    ],
    0.08,
  )
  for (let i = 0; i < 3; i++) cyl(bed, steel, 2.48 * s, -0.4 - i * 0.8, 0.65, 0.1, 0.23)
}
const head = group(scene, 0.54, -0.18, 0)
const noise = new Uint8Array(512 * 512)
for (let i = 0; i < noise.length; i++) noise[i] = rand() * 255
const tex = new T.DataTexture(noise, 512, 512, T.RedFormat)
tex.magFilter = tex.minFilter = T.LinearFilter
tex.needsUpdate = true
const skin = mat(0xe50019, 0.33, 0, { bumpMap: tex, bumpScale: 0.001 })
const shape = new T.CurvePath()
const pt = (x, y) => new T.Vector2((x - 318) / 158, (226 - y) / 158)
for (const a of [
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
    const a = edges[i - 1],
      b = edges[i]
    if ((a.x - q) * (b.x - q) > 0) continue
    const y = a.y + ((q - a.x) * (b.y - a.y)) / (b.x - a.x)
    top = Math.max(top, y)
    bottom = Math.min(bottom, y)
  }
  const w = ease(abs(x) / 0.5)
  return [
    top - (1 - w) * 0.031 * (1 - ease(abs(x) / 0.2)),
    bottom + (1 - w) * 0.04 * (1 - ease(abs(x) / 0.2)),
  ]
}
function zAt(x, y, B = bounds(x)) {
  const [u, l] = B,
    mid = (u + l) / 2,
    dy = (y - mid) / ((u - l) * 0.5)
  return (
    0.88 *
    sqrt(Math.max(0, 1 - dy * dy)) *
    pow((u - l) / 2.46, 0.75) *
    (1 - 0.09 * exp(-x * x * 9) * (1 - dy))
  )
}
const geo = new T.PlaneGeometry(1, 1, 320, 224),
  pos = geo.attributes.position,
  edge = -Math.min(...edges.map((p) => p.x)) - 0.00001
for (let i = 0; i <= 320; i++) {
  const x = edge * sin((i / 320 - 0.5) * PI),
    B = bounds(x)
  for (let j = 0; j <= 224; j++) {
    const phi = (PI * j) / 112,
      y = (B[0] + B[1] + (B[0] - B[1]) * cos(phi)) * 0.5
    pos.setXYZ(i + j * 321, x, y, zAt(x, y, B) * (j > 112 ? -1 : 1))
  }
}
geo.computeVertexNormals()
skin.side = T.DoubleSide
mesh(head, geo, skin)
function decal(p, m, x, y, w, h, r, angle = 0, off = 0.012) {
  // subdivide faces to follow the curved cheek
  const g = new RoundedBoxGeometry(w, h, 2 * r, 6, r)
  const P = g.attributes.position
  for (let i = 0; i < P.count; i++) {
    const a = P.getX(i),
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
    vertexShader: `varying vec2 xy;
      void main(){
        xy=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 xy;
      uniform float k;
      void main(){
        gl_FragColor=vec4(.001,.001,.003,k*(1.-smoothstep(.4,1.,length(xy))));
      }`,
  })
  return mesh(parent, new T.PlaneGeometry(w, h), m, x, y, z)
}
shade(bed, 0, -0.03, 0.55, 5.2, 3.85, 0.96)
const eyes = []
for (const s of [-1, 1]) {
  const x = (s * 94) / 158,
    y = 81 / 158
  const eye = group(head, x, y, zAt(x, y) + 0.01)
  eyes.push(eye)
  eye.rotation.x = -0.29
  eye.rotation.y = s * 0.08
  box(eye, ink, 0, 0, 0, 0.177, 0.228, 0.043, 0.017)
  ball(eye, lit(0xfff4dc, 1.4), -s * 0.025, 0.045, 0.024, 0.031, 0.031, 0.01)
  decal(head, pink, (s * 122) / 158, 42 / 158, 0.304, 0.101, 0.009)
}
const expression = group(head)
line(
  expression,
  ink,
  Array.from({ length: 19 }, (_, i) => {
    const x = (i - 9) / 43,
      y = 0.308 + 2.15 * x * x
    return [x, y, zAt(x, y) + 0.012]
  }),
  0.032,
)
for (const s of [-1, 1]) ball(expression, ink, s * 0.209, 0.402, zAt(0.209, 0.402) + 0.012, 0.032)
for (let i = 0; i < 2; i++) {
  const x = 152 / 158,
    y = -58 / 158,
    a = (-41 * PI) / 180 + (i * PI) / 2
  decal(head, ink, x, y, 0.84, 0.288, 0.055, a, 0.021 + i * 0.045)
  decal(head, ivory, x, y, 0.78, 0.23, 0.042, a, 0.043 + i * 0.045)
  for (const s of [-1, 1])
    for (let k = -2; k < 3; k++) {
      const dx = s * (0.263 + k * 0.032),
        dy = k % 2 ? 0 : 0.043
      for (const j of dy ? [-1, 1] : [0]) {
        const X = x + dx * cos(a) - dy * j * sin(a),
          Y = y + dx * sin(a) + dy * j * cos(a)
        ball(head, dot, X, Y, zAt(X, Y) + 0.057 + i * 0.045, 0.012)
      }
    }
}
// Plasma bag, sealed seams, drip chamber, and double-walled IV tubing.
function clear(coat) {
  const m = mat(0x478899, 0.115, 0.22, { transparent: true, opacity: coat, depthWrite: false })
  m.onBeforeCompile = (shader) =>
    (shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 float fres=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
 diffuseColor.a=min(1.,opacity+.63*fres+
   max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))*.38);
 outgoingLight+=vec3(.29,.62,.74)*fres;
 #include <opaque_fragment>`,
    ))
  return m
}
const glass = clear(0.085),
  rim = clear(0.46)
const bag = group(scene, -2.42, 1.48, 0.38)
bag.rotation.z = -0.08
bag.rotation.y = 0.23
box(bag, glass, 0, 0, 0, 1.2, 1.78, 0.48, 0.21)
box(bag, rim, 0, 0, 0, 1.31, 1.89, 0.045, 0.018)
box(bag, red, 0, -0.28, 0, 1.114, 1.085, 0.407, 0.179)
for (const s of [-1, 1])
  for (let j = 0; j < 3; j++)
    line(
      bag,
      rim,
      [
        [s * (0.22 + j * 0.09), -0.89, 0.05],
        [s * (0.33 + j * 0.086), -0.81, 0.15],
        [s * (0.37 + j * 0.08), -0.63, 0.195],
      ],
      0.009,
    )
const edgeGlass = mat(0x45798b, 0.19, 0.72)
for (const s of [-1, 1]) {
  cyl(bag, edgeGlass, 0.24 + s * 0.105, -1.335, 0, 0.007, 0.39)
  box(bag, edgeGlass, s * 0.627, 0.12, 0, 0.018, 1.88, 0.04)
  line(
    bag,
    edgeGlass,
    [
      [s * 0.627, -0.815, 0],
      [s * 0.597, -0.91, 0],
      [s * 0.39, -0.921, 0],
      [0, -0.92, 0],
    ],
    0.011,
  )
}
box(bag, edgeGlass, -0.17, -0.98, 0, 0.145, 0.28, 0.105)
cyl(bag, ivory, 0.24, -0.912, 0, 0.082, 0.27)
for (let i = 0; i < 6; i++)
  ball(bag, red, rand() * 0.78 - 0.39, 0.22 + rand() * 0.025, 0.125, 0.009 + rand() * 0.011)
for (const s of [-1, 1]) box(bag, rim, s * 0.632, 0, 0.035, 0.018, 1.84, 0.013)
for (let i = 0; i < 14; i++)
  ball(bag, glass, rand() * 0.82 - 0.41, 0.39 + rand() * 0.42, 0.13, rand() * 0.032 + 0.01)
for (const [m, x, y, r, h] of [
  [ivory, 0.24, -0.96, 0.105, 0.16],
  [teal, 0.24, -1.07, 0.114, 0.088],
  [glass, 0.24, -1.34, 0.111, 0.47],
  [steel, 0.24, -1.59, 0.099, 0.092],
  [red, 0.24, -1.49, 0.08, 0.13],
  [rim, -0.17, -0.97, 0.085, 0.25],
  [dark, -0.17, -1.12, 0.108, 0.081],
])
  cyl(bag, m, x, y, 0, r, h)
for (let j = 0; j < 2; j++) cyl(bag, chrome, 0.24, -1.14 - j * 0.39, 0, 0.119, 0.027)
const drop = ball(bag, red, 0.24, -1.27, 0, 0.058, 0.093, 0.058)
for (const x of [-0.599, 0.599]) box(bag, rim, x, 0, 0.042, 0.016, 1.82, 0.012)
box(bag, clear(0.195), 0, 0, 0, 1.21, 1.74, 0.49, 0.185)
for (let i = 0; i < 8; i++)
  box(bag, rim, -0.442, -0.62 + i * 0.181, 0.253, i % 2 ? 0.072 : 0.13, 0.014, 0.008)
line(
  bag,
  rim,
  [
    [-0.61, -0.79, 0.036],
    [-0.59, -0.91, 0.04],
    [0, -0.93, 0.03],
    [0.59, -0.91, 0.04],
    [0.61, -0.79, 0.036],
  ],
  0.018,
)
for (const s of [-1, 1])
  line(
    bag,
    rim,
    [
      [s * 0.52, -0.78, 0.106],
      [s * 0.563, -0.64, 0.154],
      [s * 0.565, 0.67, 0.135],
    ],
    0.014,
  )
const start = bag.localToWorld(v(0.24, -1.6, 0))
const curve = new T.CatmullRomCurve3([
  start,
  v(-2.52, -1.11, 0.5),
  v(-2.05, -1.54, 0.84),
  v(-1.42, -1.31, 1.22),
  v(-1.26, -0.87, 1.1),
  v(-1.04, -0.68, 0.79),
])
const flow = mesh(scene, new T.TubeGeometry(curve, 250, 0.064, 32), red)
mesh(scene, new T.TubeGeometry(curve, 250, 0.079, 32), glass)
mesh(
  scene,
  new T.TubeGeometry(curve, 250, 0.067, 32),
  mat(0x405462, 0.18, 0.43, {
    transparent: true,
    opacity: 0.08,
    side: T.BackSide,
    depthWrite: false,
  }),
)
const tip = curve.getPoint(1),
  axis = curve.getTangent(1)
for (const [m, s, r, h] of [
  [chrome, -0.14, 0.105, 0.14],
  [teal, -0.07, 0.14, 0.11],
  [ivory, 0.028, 0.155, 0.13],
  [dark, 0.11, 0.18, 0.08],
  [chrome, 0.21, 0.07, 0.22],
]) {
  const o = cyl(scene, m, ...tip.clone().addScaledVector(axis, s).toArray(), r, h)
  o.quaternion.setFromUnitVectors(v(0, 1, 0), axis)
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
const post = new T.ShaderMaterial({
  uniforms: {
    src: { value: target.texture },
    depth: { value: target.depthTexture },
    focus: { value: 8 },
    tick: { value: 0 },
  },
  vertexShader: 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
uniform sampler2D src,depth;uniform float focus,tick;varying vec2 uv0;
float dist(vec2 u){return 5./(50.-texture2D(depth,u).r*49.9);}
void main(){
 vec2 uv=uv0,q=uv-.5;float z=dist(uv);
 float blur=clamp(abs(1.-focus/z)*.048,0.,.027);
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
 col=col/n+glow*.003;
 col*=1.04-1.24*dot(q,q);
 col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
 gl_FragColor=vec4(pow(col,vec3(.49))+(noise-.5)*.025,1.);
}`,
})
mesh(quad, new T.PlaneGeometry(2, 2), post)
window.frame = (t) => {
  const u = ease((t - 0.16) / 1.22),
    awake = ease((t - 1.42) / 0.23),
    beat = (a) => exp(-a * a * 125),
    b = beat(t - 1.54) + 0.53 * beat(t - 1.79) + 0.48 * beat(t - 2.46) + 0.27 * beat(t - 2.66)
  flow.geometry.setDrawRange(0, Math.floor(250 * u) * 32 * 6)
  drop.position.y = -1.16 - 0.27 * ((t * 2.54) % 1) ** 2
  skin.color.set(0x8d5662).lerp(new T.Color(0xf00018), ease((t - 1.29) / 0.34))
  head.scale.set(1 + b * 0.04, 1 + awake * 0.05 + b * 0.11, 1 + b * 0.1)
  head.position.y = -0.18 + awake * 0.11 + 0.04 * b
  head.rotation.z = 0.06 - 0.076 * awake + 0.018 * sin(t * 4)
  for (const o of eyes) {
    o.scale.y = 0.145 + 0.855 * clamp(awake - 0.96 * beat(t - 2.12))
    o.children[1].visible = o.scale.y > 0.32
  }
  expression.scale.y = 0.39 + 0.61 * awake
  expression.position.y = 0.345 * (1 - expression.scale.y)
  expression.position.z = 0.026 * (1 - awake)
  pulse.intensity = 2.6 * b + u * 1.8 * (1 - awake)
  pulse.position.copy(curve.getPointAt(u))
  pulse.position.z += 0.19
  for (let i = 0; i < 190; i++) {
    const x = (t - 1.38) * 1.32 - i / 190
    ecg.children[i].scale.y = 1 + 3 * (beat(x * 3) + beat((x - 1.18) * 3))
    ecg.children[i].position.y = [0, 1.18].reduce(
      (a, s) => a + 0.42 * beat((x - s) * 4) - 0.2 * beat((x - s - 0.035) * 5),
      0,
    )
  }
  C.position.set(-1.1 + 0.46 * t, 0.53 - 0.09 * t, 9.65 - 0.41 * t)
  C.lookAt(-0.36 + 0.185 * t, -0.045, 0)
  post.uniforms.focus.value = C.position.z - 0.7 - 0.05 * (1 - awake)
  post.uniforms.tick.value = t
  R.setRenderTarget(target)
  R.render(scene, C)
  R.setRenderTarget(null)
  R.render(quad, cam)
  return R.domElement.toDataURL('image/jpeg', 0.99)
}
