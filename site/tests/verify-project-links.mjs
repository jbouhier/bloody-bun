import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const pages = new URL('build/pages/', root)
const project = /(?:[\w.-]+\.github\.io|github\.com[/:][\w.-]+)\/bloody-bun\b/gi
const canonical = new Set(['github.com/notacatco/bloody-bun', 'notacatco.github.io/bloody-bun'])

function check(directory, file) {
  const text = readFileSync(new URL(file, directory), 'utf8')
  for (const [link] of text.matchAll(project)) {
    assert.ok(canonical.has(link), file + ' has a stale project link: ' + link)
  }
}

// Include workflows, Markdown, installer scripts and benchmark report generators.
const files = execFileSync('git', ['grep', '-Iliz', 'github'], { cwd: root, encoding: 'utf8' })
for (const file of files.split('\0').filter(Boolean)) check(root, file)

// Check rendered links and the commands assembled by the browser bundle too.
for (const file of readdirSync(pages, { recursive: true })) {
  if (/\.(html|js)$/.test(file)) check(pages, file)
}
