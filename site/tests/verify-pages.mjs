import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'

const base = '/bloody-bun/'
const command = `curl -fsSL https://jbouhier.github.io${base}install | bash`
const read = path => readFileSync(path, 'utf8')

assert.equal(read('dist/install'), read('public/install'))
for (const file of ['../README.md', 'dist/index.html', 'dist/docs/index.html']) {
  assert.ok(read(file).replace(/<[^>]*>/g, '').includes(command), file)
}
const pages = readdirSync('dist', {recursive:true}).filter(file => file.endsWith('.html'))
for (const page of pages) {
  const html = read('dist/' + page)
  for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const repo = 'https://github.com/jbouhier/bloody-bun/blob/main/'
    if (url.startsWith(repo)) {
      const file = url.slice(repo.length).split(/[?#]/)[0]
      assert.ok(statSync('../' + file).isFile(), url)
    }
    if (/^\w+:/.test(url)) continue
    assert.ok(url.startsWith(base) || url.startsWith('#'), `${page} links outside Pages at ${url}`)
    const [route, hash] = url.split('#')
    const path = 'dist/' + (route ? route.slice(base.length).split('?')[0] : page)
    const target = path.endsWith('/') ? path + 'index.html' : path
    assert.ok(statSync(target).isFile(), url)
    if (hash) assert.ok(read(target).includes(`id="${hash}"`), `${page} → ${url}`)
  }
}

const compatibility = read('dist/docs/compatibility/index.html')
assert.ok(compatibility.includes('id="ecmascript"'))
assert.ok(compatibility.includes('github.com/tc39/test262/tree/'))
for (const file of ['../README.md', 'dist/index.html', 'dist/docs/compatibility/index.html']) {
  assert.ok(read(file).includes('103,970'), file + ' should show the verified Test262 scenario count')
}

const phases = JSON.parse(read('dist/json-phases.json'))
const table = read('dist/results/index.html').split('id="json-phases"')[1].split('</table>')[0]
const rows = [...table.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].slice(1)
assert.equal(rows.length, 4)
for (const [i, {name, samples}] of phases.results.entries()) {
  assert.ok(rows[i][1].includes(name))
  const times = samples.map(series => {
    assert.equal(series.length, 100)
    const sorted = [...series].sort((a,b) => a-b)
    return ((sorted[49]+sorted[50])/2e6).toFixed(3)
  })
  const wins = samples[1].filter((ms,j) => ms < samples[0][j]).length
  const cells = [...rows[i][1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(match => match[1])
  assert.deepEqual(cells, [...times, wins + '/100'])
}
