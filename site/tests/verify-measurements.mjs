import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync('../build/pages/' + path, 'utf8')
const files = [
  'results',
  'packages',
  'bundles',
  'modules',
  'escape-isolated',
  'escape',
  'escape-reverse',
  'escape-boundary',
  'escape-for',
  'escape-fresh',
  'escape-wrapper',
  'json-phases',
]

for (const [id, folder, os, arch] of [
  ['windows', 'windows/', 'Windows', 'amd64'],
  ['linux', 'linux/', 'Linux', 'x86_64'],
  ['macos', '', 'Darwin', 'arm64'],
]) {
  const home = read(folder + 'index.html')
  const results = read(folder + 'results/index.html')
  const base = '/bloody-bun/' + folder
  assert.ok(home.includes('data-platform="' + id + '"'))
  assert.ok(results.includes('data-platform="' + id + '"'))
  for (const path of ['windows/', 'linux/', 'macos/']) {
    assert.ok(home.includes('href="/bloody-bun/' + path + '#bench"'))
    assert.ok(home.includes('href="/bloody-bun/' + path + '#race"'))
    assert.ok(results.includes('href="/bloody-bun/' + path + 'results/"'))
  }
  const pairs = []
  for (const file of files) {
    const raw = read(folder + file + '.json')
    assert.equal(raw, readFileSync('public/' + folder + file + '.json', 'utf8'))
    const report = JSON.parse(raw)
    assert.equal(report.os.split(' ')[0], os)
    assert.equal(report.arch, arch)
    assert.ok(results.includes('href="' + base + file + '.json" download'), id + ' ' + file)
    if (files.indexOf(file) >= 5) continue
    assert.ok(home.includes('href="' + base + file + '.json" download'))
    for (const { samples } of report.results) {
      pairs.push(
        samples
          .map((series) => {
            assert.equal(series.length, 100)
            const sorted = series.toSorted((a, b) => a - b)
            return (sorted[49] + sorted[50]) / 2
          })
          .reverse(),
      )
    }
  }
  const races = [...home.matchAll(/data-times="([^"]+)"/g)].map((m) => JSON.parse(m[1]))
  assert.deepEqual(races, pairs, id + ' race')
  const medians = [...results.matchAll(/data-values="([^"]+)"/g)].map((m) => JSON.parse(m[1])[0])
  assert.deepEqual(medians, pairs.slice(0, 13).flat(), id + ' runtime and packages')
}
