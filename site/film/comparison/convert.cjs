const fs = require('node:fs'),
  d = require('./set.json')
fs.mkdirSync('data', { recursive: true })
let arr = []
for (let [i, o] of d.parts.entries()) {
  const m = d.materials[o.m]
  arr.push(o.g, ...m.color, m.rough, m.metal, m.emit, +!!m.skin, +!!m.grain, o.P.length / 3, o.I.length)
  for (let [k, vec] of Object.entries({ P: o.P, N: o.N, I: o.I })) {
    for (let v of vec) arr.push(v)
    if (k !== 'N')
      fs.writeFileSync('data/' + i + k, Buffer.from((k === 'I' ? Int32Array : Float32Array).from(vec).buffer))
  }
  delete o.P
  delete o.N
  delete o.I
}
for (let i = 0; i < 96; i++) {
  let f = d.frames[i]
  arr.push(...f.eye, ...f.aim, f.focus, ...f.lamp)
  for (let g of d.groups)
    arr.push(
      ...g.keys[i].mat
        .filter((x, k) => k % 4 !== 3)
        .map((x, k) => (k < 9 && Math.max(...g.keys[i].s) < 0.007 ? (k % 4 == 0 ? 0.012 : 0) : x)),
    )
}
fs.writeFileSync('bs/motion.bin', Buffer.from(Float32Array.from([d.parts.length, d.groups.length]).buffer))
fs.appendFileSync('bs/motion.bin', Buffer.from(Float32Array.from(arr).buffer))
for (let g of d.groups) for (let a of g.keys) delete a.mat
fs.writeFileSync('data/set.json', JSON.stringify(d))
