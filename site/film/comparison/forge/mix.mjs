import fs from 'node:fs'
const f = 48000,
  N = 4 * f,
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
const hall = take('../foundry/plant.wav'),
  prop = take('../foundry/mechanisms.wav'),
  pop = take('pop.wav')
function knock(at, k, pan = 0) {
  clip(
    at,
    0.31,
    (t) => k * exp(-t * 21) * (s(97 * t + sin(33 * t)) + 0.48 * s(354 * t) + rnd() * 0.28),
    pan,
    0.002,
  )
}
// Rotating drive and the belt rattling over rollers
hall(0, 5.5, 4, 0.39, 1, 0.145)
prop(0, 1.93, 1.46, 0.335, 0.71, 0.21)
prop(2.67, 8.13, 1.31, 0.35, 0.74, 0.27)
rumble(0, 4, 0.19)
for (let j = 0; j < 12; j++) {
  let a = 0.153 + j / 2.83
  clip(
    a,
    0.31,
    (t) => 0.093 * exp(-t * 20) * (s(61 * t) + rnd() * 0.44 + 0.25 * s(295 * t)),
    0.37 * sin(a * 1.6),
    0.003,
  )
  rumble(a + 0.023, 0.106, 0.104, -0.33, 0.16, 0.017)
}
function bell(a, amp, pan) {
  clip(
    a,
    0.62,
    (t) => amp * (s(782 * t) + 0.31 * s(1091 * t) + 0.38 * s(2350 * t)) * exp(-11 * t),
    pan,
    0.001,
  )
}
for (const a of [0.025, 0.447, 0.894, 1.34, 2.906, 3.128, 3.575]) {
  let pan = -0.24 + a * 0.11
  knock(a, 0.222, pan)
  clank(a + 0.043, 0.045)
  boom(a, 0.115, 63, 0.053)
  rumble(a - 0.023, 0.082, 0.12, pan, 0.26, 0.025)
}
prop(1.059, 13.71, 0.44, 0.67, 1.08)
clank(1.263, 0.223)
boom(1.28, 0.396, 46, 0.16)
rumble(1.268, 1.26, 0.17, 0.41, 0.32, 0.064)
rumble(1.278, 0.32, 0.16, 0.49, 0.77, 0.023)
rumble(1.32, 1.54, 0.224, 0.073, 0.108, 0.18)
rumble(1.475, 0.913, 0.089, -0.2, 0.21, 0.195)
for (let i = 0; i < 23; i++) {
  let a = 1.302 + 0.66 * rnd() ** 2
  clip(a, 0.036, (t) => 0.105 * exp(-186 * t) * rnd(), 0.33 + rnd() * 0.4, 0.0005)
}
pop(1.49, 0, 0.24, 0.68, 1.2)
bell(1.57, 0.048, -0.11)
rumble(1.827, 0.323, 0.7, -0.21, 0.09, 0.134)
knock(2.078, 0.385)
boom(2.087, 0.424, 53, 0.141)
clank(2.137, 0.178)
bell(2.141, 0.13, -0.033)
bell(2.345, 0.059, 0.069)
pop(2.695, 0, 0.31, 0.59, 0.81)
rumble(2.57, 0.33, 0.29, 0.05, 0.087, 0.121)
bell(2.93, 0.036, 0.12)
finish('forge')
