import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'

import { unzipSync } from 'fflate'

const dist = '../build/pages'
const base = '/bloody-bun/'
const command = `curl -fsSL https://notacatco.github.io${base}install | bash`
const read = (path) => readFileSync(path, 'utf8')

assert.equal(read(dist + '/install'), read('public/install'))
assert.ok(read('../README.md').includes('docs/getting-started.md#build-from-source'))
assert.ok(read('../docs/getting-started.md').includes('## Build from source'))
for (const file of [
  '../docs/getting-started.md',
  dist + '/index.html',
  dist + '/docs/index.html',
]) {
  const text = read(file).replace(/<[^>]*>/g, '')
  if (file !== dist + '/index.html') assert.ok(text.includes(command), file)
  for (const target of ['Windows x64', 'Linux x64', 'macOS ARM64']) {
    assert.ok(text.includes(target), file + ' should list ' + target)
  }
}
for (const path of ['install-dev', 'install-dev.ps1', 'install.ps1'])
  assert.equal(read(dist + '/' + path), read('public/' + path))
for (const name of [
  'bbun-windows-x86_64.zip',
  'bbun-linux-x86_64.tar.gz',
  'bbun-macos-arm64.tar.gz',
]) {
  assert.ok(read(dist + '/index.html').includes('data-archive="' + name + '"'))
  if (process.env.CI) assert.ok(statSync(dist + '/downloads/' + name).size > 0)
}
const wasm = await WebAssembly.instantiate(readFileSync(dist + '/bench.wasm'))
const lines = wasm.instance.exports
lines.__wasm_call_ctors()
assert.equal(lines.extent(0.4, 2, 0), 0)
assert.equal(lines.extent(0.4, 2, 1), 0.4)
assert.equal(lines.extent(0.4, 2, -1), 0.4)
assert.ok(lines.extent(0.4, 0, 0.2) > lines.extent(0.4, 1, 0.2))

const kit = unzipSync(readFileSync(dist + '/bloody-bun-media.zip'))
const assets = [
  'trailer.mp4',
  'trailer.vtt',
  'poster.png',
  'factory-30.mp4',
  'factory-30.vtt',
  'frank.mp4',
  'preview.gif',
  'mascot.webm',
  'sliced.png',
  'ghost.png',
  'bun.svg',
  'logo.png',
  'favicon.png',
  'horizontal.png',
  'vertical.png',
]
assert.deepEqual(Object.keys(kit).sort(), assets.sort())
for (const name of assets) {
  assert.ok(readFileSync(dist + '/' + name).equals(kit[name]), name)
}

const pages = readdirSync(dist, { recursive: true }).filter((file) => file.endsWith('.html'))
for (const page of pages) {
  const html = read(dist + '/' + page)
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const repo = 'https://github.com/notacatco/bloody-bun/blob/main/'
    if (url.startsWith(repo)) {
      const file = url.slice(repo.length).split(/[?#]/)[0]
      assert.ok(statSync('../' + file).isFile(), url)
    }
    if (/^\w+:/.test(url)) continue
    assert.ok(url.startsWith(base) || url.startsWith('#'), `${page} links outside Pages at ${url}`)
    const [route, hash] = url.split('#')
    const path = dist + '/' + (route ? route.slice(base.length).split('?')[0] : page)
    const target = path.endsWith('/') ? path + 'index.html' : path
    assert.ok(statSync(target).isFile(), url)
    if (hash) assert.ok(read(target).includes(`id="${hash}"`), `${page} → ${url}`)
  }
}

const version = read('../package.blood').match(/version: "([^"]+)"/)[1]
const release = base + `docs/releases/${version}/`
const home = read(dist + '/index.html')
assert.ok(home.includes(`href="${release}"`))
assert.ok(home.includes(`>v${version.split('.').slice(0, 2).join('.')}</a>`))
assert.ok(read(dist + '/docs/index.html').includes(`href="${release}"`))
assert.ok(home.includes('github.com/notacatco/bloody-bun/releases/latest/download/SHA256SUMS.txt'))
assert.ok(!home.includes('install-dev'))
assert.ok(read(dist + '/docs/releases/1.0.0/index.html').includes('id="upgrade"'))
const notes = read(dist + `/docs/releases/${version}/index.html`)
assert.ok(notes.includes('href="' + base + 'docs/compatibility/#1x-support-policy"'))
assert.ok(notes.includes('id="upgrade"'))

const compatibility = read(dist + '/docs/compatibility/index.html')
assert.ok(compatibility.includes('id="ecmascript"'))
assert.ok(compatibility.includes('github.com/tc39/test262/tree/'))
assert.ok(read('../README.md').includes('docs/runtime.md#ecmascript'))
for (const file of ['../docs/runtime.md', dist + '/docs/compatibility/index.html']) {
  assert.ok(
    read(file).includes('103,970'),
    file + ' should show the verified Test262 scenario count',
  )
}

for (const suite of [
  'results',
  'packages',
  'modules',
  'bundles',
  'json-phases',
  'escape',
  'escape-isolated',
  'escape-reverse',
  'escape-boundary',
  'escape-fresh',
  'escape-for',
  'escape-wrapper',
]) {
  assert.equal(read(`${dist}/${suite}.json`), read(`public/${suite}.json`), suite)
}

const phases = JSON.parse(read(dist + '/json-phases.json'))
const input = JSON.parse(read('../bench/fixtures/nested-input.json'))
assert.equal(new Set(input.names).size, 25000)
assert.equal(input.names.length, 25000)
assert.equal(input.scores.length, 25000)
assert.deepEqual(
  [...input.ids].sort((a, b) => a - b),
  Array.from({ length: 25000 }, (_, i) => i),
)
const checksum = input.ids.reduce((sum, id, i) => sum + id * (i + 1) + input.scores[i] + 1, 0)
assert.ok(phases.results.every((row) => row.expected === String(checksum)))
assert.ok(read(dist + '/results/index.html').includes(checksum.toLocaleString('en-US')))
const table = read(dist + '/results/index.html')
  .split('id="json-phases"')[1]
  .split('</table>')[0]
const rows = [...table.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].slice(1)
assert.equal(rows.length, 5)
for (const [i, { name, samples }] of phases.results.entries()) {
  assert.ok(rows[i][1].includes(name))
  const times = samples.map((series) => {
    assert.equal(series.length, 100)
    const sorted = [...series].sort((a, b) => a - b)
    return ((sorted[49] + sorted[50]) / 2e6).toFixed(3)
  })
  const wins = samples[1].filter((ms, j) => ms < samples[0][j]).length
  const cells = [...rows[i][1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((match) => match[1])
  assert.deepEqual(cells, [...times, wins + '/100'])
}

const comparison = read(dist + '/results/html-imports/index.html')
const { samples } = JSON.parse(read('../bench/results/html-imports.json'))
const tables = [...comparison.matchAll(/<table[^>]*>(.*?)<\/table>/gs)]
const rowsOf = (table) => [...table.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].slice(1)
const baseline = JSON.parse(read('../bench/results/loop-baseline.json'))
const median100 = (values) => {
  assert.equal(values.length, 100)
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[49] + sorted[50]) / 2
}
for (const suite of ['escape-wrapper', 'escape-for', 'escape-fresh']) {
  const fresh = JSON.parse(read(dist + '/' + suite + '.json'))
  const freshTable = read(dist + '/results/index.html')
    .split('id="' + suite + '"')[1]
    .split('</table>')[0]
  const freshRows = rowsOf(freshTable)
  assert.equal(freshRows.length, 8)
  for (const [i, { name, units, samples }] of fresh.results.entries()) {
    assert.ok(freshRows[i][1].includes('>' + name + '</th>'))
    const cells = [...freshRows[i][1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, ''),
    )
    assert.deepEqual(
      cells,
      samples.map((series) => {
        const ns = median100(series)
        return ns.toFixed(1) + ' ns' + (((units / ns) * 1e9) / 1048576).toFixed(1) + ' MiB/s'
      }),
    )
  }
}
const wrapperCases = JSON.parse(read(dist + '/escape-wrapper.json')).results
const forCases = JSON.parse(read(dist + '/escape-for.json')).results
const mapCases = JSON.parse(read(dist + '/escape-fresh.json')).results
for (const [i, { name, units, iterations, code }] of forCases.entries()) {
  const wrapped = wrapperCases[i]
  assert.deepEqual([wrapped.name, wrapped.units, wrapped.iterations], [name, units, iterations])
  assert.equal(
    wrapped.code
      .replace('function escapeOne(value) {\n  return Bun.escapeHTML(value);\n}\n', '')
      .replace('escapeOne(strings[i])', 'Bun.escapeHTML(strings[i])'),
    code,
  )
  assert.ok(wrapped.code.includes('outputs[i] = escapeOne(strings[i])'))
  const other = mapCases[i]
  assert.deepEqual([name, units, iterations], [other.name, other.units, other.iterations])
  assert.equal(code.split('\n')[0], other.code.split('\n')[0])
  assert.ok(code.includes('outputs[i] = Bun.escapeHTML(strings[i])'))
  assert.ok(!code.includes('.map('))
}
for (const [suite, anchor, baseline = suite + '-before'] of [
  ['block', 'wrapper-block-results', 'loop-after'],
  ['loop', 'wrapper-loop-results', 'return-after'],
  ['return', 'wrapper-call-results'],
  ['escape-wrapper', 'fresh-html-wrapper'],
  ['escape-for', 'fresh-html-for-loop'],
  ['escape-fresh', 'fresh-string-results-on-apple-m3-pro'],
]) {
  const beforeFresh = JSON.parse(read('../bench/results/' + baseline + '.json')).results
  const afterFresh = JSON.parse(read('../bench/results/' + suite + '-after.json')).results
  const history = read(dist + '/results/methodology/index.html').split('id="' + anchor + '"')[1]
  const historyRows = rowsOf(history.split('</table>')[0])
  assert.equal(historyRows.length, afterFresh.length)
  for (const [
    i,
    {
      name,
      code,
      samples: [bun, after],
    },
  ] of afterFresh.entries()) {
    assert.equal(beforeFresh[i].code, code)
    const cells = [...historyRows[i][1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1])
    const wins = after.filter((v, j) => v < bun[j]).length
    assert.deepEqual(cells, [
      name,
      ...[beforeFresh[i].samples[1], after, bun].map((v) => median100(v).toFixed(1)),
      wins + '/100',
    ])
  }
}
const profiles = read(dist + '/results/index.html')
  .split('data-profile="')
  .slice(1)
assert.equal(profiles.length, 4)
for (const [i, suite] of [
  'escape-isolated',
  'escape',
  'escape-reverse',
  'escape-boundary',
].entries()) {
  const { results } = JSON.parse(read(`${dist}/${suite}.json`))
  const rows = rowsOf(profiles[i].split('</table>')[0])
  assert.equal(rows.length, results.length)
  for (const { name, samples } of results) {
    const row = rows.find(([, html]) => html.includes('>' + name + '</th>'))
    assert.ok(row, suite + ' ' + name)
    const cells = [...row[1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1])
    assert.deepEqual(
      cells,
      samples.map((values) => median100(values).toFixed(1)),
    )
  }
}

for (const [i, suite] of [
  'escape-isolated',
  'escape-boundary',
  'escape',
  'escape-reverse',
].entries()) {
  const { results } = JSON.parse(read('../bench/results/loop-after/' + suite + '.json'))
  const rows = rowsOf(tables[i][1])
  assert.equal(rows.length, results.length)
  for (const [
    j,
    {
      name,
      samples: [bun, after],
    },
  ] of results.entries()) {
    const cells = [...rows[j][1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1])
    assert.deepEqual(cells, [
      name,
      ...[baseline[suite][name], after, bun].map((v) => median100(v).toFixed(1)),
    ])
  }
}
const imports = JSON.parse(read('../bench/results/loop-after/modules.json')).results
const importRows = rowsOf(tables[4][1])
assert.equal(importRows.length, imports.length)
for (const [
  i,
  {
    name,
    samples: [bun, after],
  },
] of imports.entries()) {
  const cells = [...importRows[i][1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((m) => m[1])
  const wins = after.filter((v, j) => v < bun[j]).length
  assert.deepEqual(cells, [
    name,
    ...[baseline.modules[name], after, bun].map((v) => median100(v).toFixed(1)),
    wins + '/100',
  ])
}
const timings = rowsOf(tables.at(-1)[1])
assert.equal(timings.length, 27)
assert.equal(timings.length, Object.keys(samples).length)
let faster = 0
for (const [, row] of timings) {
  const [name, ...cells] = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((match) => match[1])
  const [bun, before, after] = samples[name].map((series) => {
    assert.equal(series.length, name === 'changing inputs' ? 100 : 30)
    const sorted = [...series].sort((a, b) => a - b)
    const mid = sorted.length / 2
    return (sorted[mid - 1] + sorted[mid]) / 2
  })
  assert.ok(after < before)
  if (after < bun) faster++
  assert.equal(cells.length, 4)
  for (const [i, value] of [before, after, bun, before / after].entries()) {
    const displayed = Number(cells[i].replace(/[,×]/g, ''))
    assert.ok(Math.abs(displayed - value) <= (i === 3 ? 0.005001 : 0.050001), name)
  }
}
assert.equal(faster, 14)
assert.ok(read(dist + '/results/index.html').includes('href="/bloody-bun/results/html-imports/"'))
