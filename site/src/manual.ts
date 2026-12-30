import { posix } from 'node:path'

export const groups = {
  'Start here': [
    ['docs/getting-started.md', 'docs/', 'Getting started'],
    ['docs/playground.md', 'docs/playground/', 'Playground'],
  ],
  Reference: [
    ['docs/cli.md', 'docs/cli/', 'CLI reference'],
    ['docs/packages.md', 'docs/packages/', 'Package manager'],
    ['docs/runtime.md', 'docs/compatibility/', 'Compatibility'],
  ],
  Benchmarks: [
    ['docs/benchmark-results.md', 'docs/benchmarks/', 'Results'],
    ['docs/benchmarks.md', 'results/methodology/', 'Run benchmarks'],
    ['docs/html-imports.md', 'results/html-imports/', 'HTML & imports'],
  ],
  Internals: [
    ['bbun/README.md', 'docs/portable-engine/', 'Portable engine'],
    ['docs/performance.md', 'engineering/performance/', 'Runtime performance'],
    ['docs/string-simd.md', 'engineering/string-simd/', 'String SIMD'],
    ['docs/html-profile.md', 'engineering/html-escaping/', 'HTML escaping'],
  ],
  Project: [
    ['RELEASE-1.1.0.md', 'docs/releases/1.1.0/', '1.1.0 release notes'],
    ['RELEASE-1.0.0.md', 'docs/releases/1.0.0/', '1.0.0 release notes'],
    ['docs/development.md', 'docs/development/', 'Development'],
    ['docs/media.md', 'docs/media/', 'Media kit'],
  ],
} as const

export const pages = Object.values(groups).flat()

const base = import.meta.env.BASE_URL
export const source = 'https://github.com/notacatco/bloody-bun/blob/main/'

// Keep repository-relative Markdown usable on GitHub and in release archives.
export function siteLinks(html: string, file: string) {
  return html.replace(/href="([^"]+)"/g, (attr, href: string) => {
    if (href.startsWith('https://notacatco.github.io/bloody-bun/')) {
      return `href="${base}${href.slice('https://notacatco.github.io/bloody-bun/'.length)}"`
    }
    if (/^(?:#|\/|\w+:)/.test(href)) return attr
    const [path, suffix = ''] = href.split(/(?=[?#])/, 2)
    const target = posix.join(posix.dirname(file), path)
    const page = pages.find(([name]) => name === target)
    const url = page
      ? base + page[1]
      : target.startsWith('site/public/')
        ? base + target.slice('site/public/'.length)
        : source + target
    return `href="${url}${suffix}"`
  })
}
