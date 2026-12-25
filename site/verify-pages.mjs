import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const base = '/bloody-bun/'
const command = `curl -fsSL https://jbouhier.github.io${base}install | bash`
const read = path => readFileSync(path, 'utf8')

assert.equal(read('dist/install'), read('public/install'))
assert.ok(read('../README.md').includes(command))
assert.ok(read('dist/index.html').includes(command))
for (const page of ['index.html', 'play/index.html', 'results/index.html']) {
  for (const [, url] of read('dist/' + page).matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    assert.ok(url.startsWith(base), `${page} links outside Pages at ${url}`)
    const path = 'dist/' + url.slice(base.length).split(/[?#]/)[0]
    assert.ok(statSync(path.endsWith('/') ? path + 'index.html' : path).isFile(), url)
  }
}
