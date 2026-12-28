import preview from '../../docs/assets/preview.gif?url'
import { posix } from 'node:path'

export const pages = [
  ['docs/getting-started.md', 'docs/', 'Getting started'],
  ['docs/cli.md', 'docs/cli/', 'CLI reference'],
  ['docs/runtime.md', 'docs/compatibility/', 'Compatibility'],
  ['docs/packages.md', 'docs/packages/', 'Package manager'],
  ['engine/README.md', 'docs/portable-engine/', 'Portable engine'],
  ['docs/playground.md', 'docs/playground/', 'Playground'],
  ['docs/development.md', 'docs/development/', 'Development'],
  ['docs/benchmarks.md', 'results/methodology/', 'Benchmark methodology'],
  ['docs/html-imports.md', 'results/html-imports/', 'HTML and import timings'],
  ['docs/string-simd.md', 'engineering/string-simd/', 'String SIMD'],
  ['docs/performance.md', 'engineering/performance/', 'Runtime performance'],
  ['docs/html-profile.md', 'engineering/html-escaping/', 'HTML escaping'],
  ['docs/media.md', 'docs/media/', 'Media kit'],
] as const

const base = import.meta.env.BASE_URL
export const source = 'https://github.com/jbouhier/bloody-bun/blob/main/'

// Keep repository-relative Markdown usable on GitHub and in release archives.
export function siteLinks(html: string, file: string) {
  if (file === 'docs/media.md') html = html.replaceAll('"assets/preview.gif"', '"'+preview+'"')
  return html.replace(/href="([^"]+)"/g, (attr, href: string) => {
    if (href.startsWith('https://jbouhier.github.io/bloody-bun/')) {
      return `href="${base}${href.slice('https://jbouhier.github.io/bloody-bun/'.length)}"`
    }
    if (/^(?:#|\/|\w+:)/.test(href)) return attr
    const [path, suffix = ''] = href.split(/(?=[?#])/, 2)
    const target = posix.join(posix.dirname(file), path)
    const page = pages.find(([name]) => name === target)
    const url = page ? base + page[1] : target.startsWith('site/public/')
      ? base + target.slice('site/public/'.length) : source + target
    return `href="${url}${suffix}"`
  })
}
