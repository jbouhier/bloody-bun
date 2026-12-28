// Render Blood's SVGs with the same fonts and browser as the site.
import { readdirSync, readFileSync } from 'node:fs'

import { launch } from './browser.mjs'
const dir = process.argv[2]
const encoded = (path) => readFileSync(path).toString('base64')
const browser = await launch()
try {
  const page = await browser.newPage()
  await page.setContent(`<style>
    @font-face{font-family:Anton;src:url(data:font/woff2;base64,${encoded('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2')})}
    @font-face{font-family:Space;src:url(data:font/woff2;base64,${encoded('node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff2')})}
    body{margin:0}
    svg{display:block}
  </style><main></main>`)
  const logo = 'data:image/svg+xml;base64,' + encoded('public/bun.svg')
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.svg'))) {
    const svg = readFileSync(dir + '/' + name, 'utf8')
    const size = await page.evaluate(
      async (markup) => {
        document.querySelector('main').innerHTML = markup
        const svg = document.querySelector('svg')
        await Promise.all([...svg.querySelectorAll('image')].map((img) => img.decode()))
        await document.fonts.ready
        return { width: svg.width.baseVal.value, height: svg.height.baseVal.value }
      },
      svg.replace('href="bun.svg"', 'href="' + logo + '"'),
    )
    await page.setViewportSize(size)
    await page.screenshot({
      omitBackground: name === 'logo.svg' || name === 'favicon.svg',
      path: dir + '/' + name.replace(/\.svg$/, '.png'),
    })
  }
} finally {
  await browser.close()
}
