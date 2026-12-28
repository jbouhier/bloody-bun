import { chromium } from '../../node_modules/playwright-core/index.mjs'
export const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  args: [
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--use-angle=metal',
    '--disable-background-timer-throttling',
  ],
})
export const page = await browser.newPage()
console.log(
  await page.evaluate(() => {
    const g = document.createElement('canvas').getContext('webgl2')
    return g?.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  }),
)
