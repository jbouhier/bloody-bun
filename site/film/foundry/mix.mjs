import fs from 'node:fs'
const f = 48000,
  N = 40 * f,
  { sin, exp, tanh, PI, min, max } = Math,
  s = (x) => sin(x * PI * 2),
  cl = (x) => max(0, min(1, x))
let seed = 4526
const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
const L = new Float32Array(N),
  R = L.slice()
function clip(at, len, fn, pan = 0, fade = 0.008) {
  let start = Math.round(at * f)
  for (let i = 0; i < len * f && i + start < N; i++) {
    let t = i / f,
      j = start + i,
      k = min(1, t / fade, (len - t) / fade),
      x = fn(t) * k
    L[j] += x * (1 - pan)
    R[j] += x * (1 + pan)
  }
}
function take(name) {
  let b = fs.readFileSync(name),
    w = new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 2)
  return (at, from, len, gain = 1, rate = 1, fade = 0.035) => {
    for (let i = 0; i < len * f; i++) {
      let j = i + Math.round(at * f),
        idx = (from * f + i * rate) | 0,
        k = (cl(min(i, len * f - i) / f / fade) * gain) / 32768
      if (idx * 2 + 1 >= w.length || j >= N) break
      L[j] += w[2 * idx] * k
      R[j] += w[2 * idx + 1] * k
    }
  }
}
function rumble(at, len, amp, pan = 0, lp = 0.035, fade = 0.1) {
  let x = 0,
    y = 0
  clip(
    at,
    len,
    () => {
      x += lp * (rnd() - x)
      y += 0.004 * (x - y)
      return (x - y) * amp
    },
    pan,
    fade,
  )
}
function boom(at, amp, hz, d = 0.26) {
  clip(
    at,
    d * 5,
    (t) =>
      amp *
      exp(-t / d) *
      (s(t * hz + 1.6 * (1 - exp(-60 * t))) +
        0.35 * s(2 * t * hz + 0.5 * (1 - exp(-90 * t))) +
        0.19 * s(3 * t * hz)),
    0,
    0.002,
  )
}
function clank(at, k) {
  clip(
    at,
    0.84,
    (t) =>
      k *
      (rnd() * exp(-131 * t) + (s(t * 671) + 0.63 * s(t * 1244) + 0.31 * s(t * 3208)) * exp(-14 * t) * 0.41),
    -0.09,
    0.001,
  )
}
function finish(name) {
  for (let i = 0; i < 5; i++) {
    let d = [2551, 3457, 5281, 7273, 11083][i],
      gain = 0.135 - i * 0.015
    for (let j = N - 1; j >= d; j--) {
      L[j] += R[j - d] * gain
      R[j] += L[j - d] * gain * 0.93
    }
  }
  let b = Buffer.alloc(44 + N * 4)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(2, 22)
  b.writeUInt32LE(f, 24)
  b.writeUInt32LE(4 * f, 28)
  b.writeUInt16LE(4, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(N * 4, 40)
  for (let i = 0; i < N; i++) {
    let gain = 29100 * cl(min(i / 3200, (N - i) / 13000))
    b.writeInt16LE(gain * tanh(L[i] * 1.66), 44 + i * 4)
    b.writeInt16LE(gain * tanh(R[i] * 1.66), 46 + i * 4)
  }
  fs.writeFileSync(name + '/sound.wav', b)
  L.fill(0)
  R.fill(0)
}
const hall = take('plant.wav'),
  prop = take('mechanisms.wav'),
  wet = take('splatter.wav'),
  drip = take('drips.wav'),
  pop = take('pop.wav')
function hiss(at, len, k, pan = 0) {
  rumble(at, len, k, pan, 0.35, len * 0.22)
}
function knock(at, k, pan = 0) {
  clip(
    at,
    0.31,
    (t) => k * exp(-t * 21) * (s(97 * t + sin(33 * t)) + 0.48 * s(354 * t) + rnd() * 0.28),
    pan,
    0.002,
  )
}
// Closed doors, then rush of air and synchronized shoes.
rumble(0, 26.29, 0.121)
hall(0, 8, 1.95, 0.11)
hall(1.23, 0.12, 17.99, 0.32, 1, 0.63)
hall(18.88, 13.24, 7.36, 0.178, 1, 0.3)
hall(27.22, 14.54, 12.76, 0.047, 0.69, 0.71)
prop(0.33, 1.68, 2.59, 1.57, 0.864)
boom(0.78, 0.38, 49)
clank(0.91, 0.24)
boom(2.056, 0.36, 45)
for (let j = 0; j < 13; j++) {
  let a = 1.81 + j * 0.393
  knock(a, 0.189, -0.22 + j * 0.04)
  clank(a + 0.052, 0.035)
}
for (let j = 0; j < 6; j++) hiss(6.87 + j * 0.166, 0.15, 0.105, -0.42)
for (let a of [7.86, 8.25, 8.64]) clip(a, 0.186, (t) => 0.064 * (s(463 * t) + 0.48 * s(926 * t)), 0.31)
hiss(8.63, 0.48, 0.39)
prop(8.91, 13.64, 1.27, 1.06)
boom(9.125, 0.75, 39, 0.34)
wet(9.135, 0.275, 0.91, 0.74)
clank(9.545, 0.157)
hiss(9.53, 0.81, 0.36, 0.36)
drip(10.61, 0, 1.11, 0.67)
pop(10.392, 0, 0.27, 1.29, 1.34, 0.001)
prop(10.31, 15.32, 0.57, 1.72)
for (let j = 0; j < 9; j++) clank(11.9 + j * 0.072, 0.12 * (1 - j / 11))
clip(12.59, 0.61, (t) => 0.18 * exp(-6 * t) * (s(t * 1561) + 0.43 * s(t * 2352)), 0.12)
for (let j = 0; j < 3; j++) {
  let at = 13.754 + j * 0.968
  hiss(at - 0.32, 0.307, 0.22)
  boom(at, 0.294, 75, 0.098)
  knock(at + 0.055, 0.214)
  prop(at, 15.733, 0.29, 1.18)
}
// Saw, inspection sequence, emergency stop and last revolutions.
clip(
  16.15,
  2.39,
  (t) =>
    0.038 *
    (s(350 * t + 211 * t * t + sin(t * 121)) + 0.5 * s(714 * t + 421 * t * t)) *
    (1 + 0.28 * s(59 * t)),
  0,
  0.285,
)
hiss(16.225, 2.38, 0.239)
prop(16.39, 11.19, 1.942, 1.01, 1.03)
for (let i = 0; i < 5; i++) {
  let at = 16.936 + i * 0.342
  wet(at, 0.29, 0.354, 0.47, 1.24 + i * 0.083)
  knock(at, 0.254, 0.42 - i * 0.21)
}
drip(18.46, 0, 0.87, 1.044)
for (let i = 0; i < 3; i++) {
  let a = 19.605 + i * 0.41
  clank(a, 0.071)
  clip(a, 0.158, (t) => 0.084 * s(967 * t) * exp(-11 * t), -0.43 + i * 0.28)
}
clip(
  20.845,
  0.88,
  (t) => 0.061 * (s(146 * t) + 0.67 * s(292 * t) + 0.6 * s(438 * t)) * (0.8 + 0.2 * s(9 * t)),
  0.29,
)
hiss(22.131, 0.451, 0.288)
boom(22.55, 0.481, 63, 0.13)
clank(22.563, 0.415)
prop(22.45, 17.02, 0.412, 0.81, 0.79)
prop(23.43, 11.154, 2.962, 1.26, 0.837)
clip(
  23.39,
  2.76,
  (t) =>
    0.086 *
    (s(87 * t - 1.3 * t * t) + 0.51 * s(174 * t - 2.6 * t * t) + rnd() * 0.42) *
    (1 + 0.48 * s(44 * t)),
  0,
  0.114,
)
for (let j = 0; j < 5; j++) {
  let at = 24.113 + 0.396 * j
  wet(at, j % 2 ? 0.272 : 1.758, 0.504, 0.702, 0.83 + rnd() * 0.19)
  boom(at, 0.299, 67, 0.1)
}
prop(25.956, 13.675, 0.925, 0.783, 0.78)
boom(26.18, 0.43, 37, 0.191)
for (let i = 0; i < 6; i++) clank(27.14 + i * 0.093, 0.095)
drip(27.5, 0, 0.868, 0.782)
prop(28.321, 15.027, 1.109, 1.052)
hiss(28.355, 0.373, 0.178)
prop(29.31, 17.027, 0.458, 1.27)
knock(29.412, 0.419)
boom(29.433, 0.227, 69, 0.13)
prop(30.008, 18.06, 1.06, 3.17)
clank(30.51, 0.164)
rumble(26.96, 12.813, 0.05)
// Ceramic, liquid, suction, a wink, the lamp losing power.
clip(31.772, 0.76, (t) => 0.063 * exp(-8 * t) * (s(1943 * t) + s(3118 * t) * 0.56), -0.26)
drip(31.78, 0, 1.411, 0.99, 0.71)
hiss(31.872, 1.562, 0.091, -0.33)
for (let i = 0; i < 62; i++) {
  let a = 31.792 + i * 0.024,
    h = 237 + 108 * rnd() + i * 3.2
  clip(a, 0.128, (t) => 0.072 * exp(-39 * t) * s(t * h + 1932 * t * t), -0.236)
}
for (let i = 0; i < 55; i++) {
  let a = 33.92 + i * 0.035 + 0.019 * rnd(),
    h = 241 + 143 * rnd()
  clip(a, 0.172, (t) => 0.09 * exp(-27 * t) * s(t * h + 782 * t * t), 0.051)
}
rumble(33.96, 1.93, 0.188, 0.08, 0.071, 0.23)
clip(
  34.06,
  1.874,
  (t) => 0.036 * s(202 * t + 44 * t * t + 1.31 * sin(26 * t)) * (1 + 0.56 * s(22 * t)),
  0.075,
  0.21,
)
pop(36.045, 0, 0.21, 1.53, 1.67, 0.001)
clip(36.515, 0.358, (t) => 0.151 * (s(t * 1808) + 0.42 * s(t * 2611)) * exp(-12 * t), 0.14)
drip(37.69, 0, 0.849, 1.12)
knock(37.79, 0.181, 0.25)
knock(38.17, 0.083, 0.21)
for (let a of [38.794, 39.014, 39.202]) {
  clank(a, 0.082)
  clip(a, 0.068, (t) => 0.054 * (rnd() + s(83 * t)))
}
finish('Factory')
