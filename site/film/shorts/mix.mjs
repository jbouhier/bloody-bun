import fs from 'node:fs'

const f = 48000,
  N = 20 * f,
  { sin, exp, tanh, PI, min, max } = Math,
  s = (x) => sin(x * PI * 2),
  cl = (x) => max(0, min(1, x))
let seed = 4526
const rnd = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 1073741824 - 1
}
const L = new Float32Array(N),
  R = L.slice()
function clip(at, len, fn, pan = 0, fade = 0.008) {
  const start = Math.round(at * f)
  for (let i = 0; i < len * f && i + start < N; i++) {
    const t = i / f,
      j = start + i,
      k = min(1, t / fade, (len - t) / fade),
      x = fn(t) * k
    L[j] += x * (1 - pan)
    R[j] += x * (1 + pan)
  }
}
function take(name) {
  const b = fs.readFileSync(name),
    w = new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 2)
  return (at, from, len, gain = 1, rate = 1, fade = 0.035) => {
    for (let i = 0; i < len * f; i++) {
      const j = i + Math.round(at * f),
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
      (rnd() * exp(-131 * t) +
        (s(t * 671) + 0.63 * s(t * 1244) + 0.31 * s(t * 3208)) * exp(-14 * t) * 0.41),
    -0.09,
    0.001,
  )
}
function finish(name) {
  for (let i = 0; i < 5; i++) {
    const d = [2551, 3457, 5281, 7273, 11083][i],
      gain = 0.135 - i * 0.015
    for (let j = N - 1; j >= d; j--) {
      L[j] += R[j - d] * gain
      R[j] += L[j - d] * gain * 0.93
    }
  }
  const b = Buffer.alloc(44 + N * 4)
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
    const gain = 29100 * cl(min(i / 3200, (N - i) / 13000))
    b.writeInt16LE(gain * tanh(L[i] * 1.66), 44 + i * 4)
    b.writeInt16LE(gain * tanh(R[i] * 1.66), 46 + i * 4)
  }
  fs.writeFileSync(name + '/sound.wav', b)
  L.fill(0)
  R.fill(0)
}
const clinical = take('theater.wav'),
  industrial = take('press.wav')
clinical(0, 0, 6.79, 5)
clinical(6.55, 1.18, 3.58, 3.1)
clinical(10.14, 6.78, 2.27, 1.42)
clinical(15.48, 10.1, 4.52, 1.13)
rumble(0, 19.9, 0.068)
for (const a of [0.45, 0.69, 0.865]) {
  clank(a, 0.125)
  clip(a, 0.109, (t) => 0.068 * s(t * 132) * exp(-t * 14))
}
clip(0.89, 9.18, (t) => (0.023 + 0.004 * s(t * 3)) * s(754 * t) + 0.008 * s(1508 * t), 0.36, 0.07)
clip(6.448, 0.24, (t) => 0.21 * exp(-29 * t) * s(391 * t + 1997 * t * t), -0.31)
for (let i = 0; i < 36; i++) {
  const a = 6.52 + i * 0.088 + 0.036 * rnd(),
    hz = 172 + 114 * rnd()
  clip(a, 0.13, (t) => 0.062 * exp(-42 * t) * s(hz * t + 1500 * t * t), -0.53 + i * 0.027)
}
rumble(6.47, 3.51, 0.28, -0.26, 0.081, 0.45)
clip(6.5, 3.55, (t) => 0.084 * s(49 * t + 12 * t * t) + 0.027 * s(107 * t + 15 * t * t), 0, 0.52)
for (const a of [10.31, 11.58, 12.58, 13.35, 13.94, 14.43, 14.82, 15.12, 15.37, 19.12]) {
  if (a < 19) {
    boom(a, 0.33, 52, 0.118)
    boom(a + 0.165, 0.21, 63, 0.072)
  }
  clip(a, 0.112, (t) => 0.073 * s(t * 998) + 0.013 * s(1996 * t), 0.25, 0.009)
}
rumble(14.94, 0.86, 0.3, 0, 0.084, 0.29)
boom(15.69, 0.52, 40, 0.24)
boom(16.26, 0.4, 56, 0.15)
clank(16.28, 0.17)
finish('Transfusion')
industrial(0.19, 0.32, 3.46, 4.6, 0.87)
industrial(3.02, 12.04, 1.63, 5.7)
industrial(4.5, 0.48, 5.92, 3.4, 0.43)
industrial(10.41, 13.68, 1.045, 0.97)
industrial(11.42, 16.71, 1.92, 2.6, 1.26, 0.16)
industrial(15.08, 14.69, 2.75, 1.1, 0.78)
industrial(16.61, 15.6, 2.81, 0.54, 0.47)
rumble(0, 20, 0.105)
rumble(4.55, 5.98, 0.25, 0, 0.026, 0.57)
clip(0.4, 4.1, (t) => 0.039 * (s(t * 49) + 0.65 * s(98 * t)), 0, 0.45)
clip(
  4.54,
  6.1,
  (t) =>
    0.066 *
    (s(68 * t - 2 * t * t) + 0.76 * s(136 * t - 4 * t * t) + 0.27 * s(408 * t - 12 * t * t)) *
    (1 + 0.18 * s(t * 6)),
  0,
  0.25,
)
for (const a of [3.09, 3.65, 4.13, 4.39, 4.57, 6.74, 11.38, 13.21, 15.21]) clank(a, 0.15)
for (let j = 0; j < 4; j++)
  clip(
    7.48 + j * 0.75,
    0.49,
    (t) => 0.037 * s((292 + j * 70) * t + 63 * t * t + 1.7 * s(7 * t)),
    0.18,
    0.18,
  )
boom(10.7, 0.72, 41, 0.29)
rumble(10.71, 0.73, 0.46, 0.125, 0.1, 0.08)
rumble(11.45, 1.68, 0.106, -0.24, 0.27, 0.23)
clip(14.02, 1.17, (t) => 0.047 * s(t * 351 + 243 * t * t), 0, 0.2)
boom(15.25, 0.39, 89, 0.1)
for (let i = 0; i < 103; i++) {
  const t = 15.28 + 3.83 * (rnd() + 1) * 0.5
  rumble(t, 0.11 + 0.065 * rnd(), 0.066, rnd() * 0.77, 0.53, 0.05)
}
clip(16.44, 0.58, (t) => 0.102 * exp(-3 * t) * s(119 * t + 430 * t * t))
boom(17.77, 0.39, 67, 0.144)
boom(18.03, 0.13, 82, 0.071)
clip(18.79, 0.12, (t) => 0.055 * s(613 * t + 1700 * t * t) * exp(-34 * t))
finish('Squeeze')
