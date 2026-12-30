import assert from 'node:assert/strict'
import { launchChromium } from '../browser.mjs'
import { pauseMascotClock, startMascot } from './mascot-clock.mjs'

const browser = await launchChromium()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } })
  await pauseMascotClock(page)
  await startMascot(page, process.env.SITE_URL || 'http://127.0.0.1:4321/')
  const mascot = page.locator('#mascot')
  const face = () =>
    mascot.locator('canvas').evaluate((c) => {
      const g = c.getContext('2d')
      const dark = (x, y, w, h) => {
        const data = g.getImageData(x, y + 190, w, h).data
        let n = 0
        for (let i = 0; i < data.length; i += 4) if (data[i] < 50 && data[i + 3] > 240) n++
        return n
      }
      return [dark(195, 163, 40, 51), dark(379, 145, 55, 56), dark(200, 120, 40, 39)]
    })
  await page.clock.runFor(200)
  const open = await face()
  const now = await page.evaluate(() => performance.now())
  await page.clock.fastForward(Math.round(1000 * Math.PI - now) - 35)
  await page.clock.runFor(45)
  const blink = await face()
  console.log({ open, blink })
  await page.locator('.orbit').screenshot({ path: '/tmp/bbun-blink.png' })
  for (let i = 0; i < 2; i++) {
    assert.ok(open[i] > 700)
    assert.ok(blink[i] > 80 && blink[i] < open[i] * 0.4)
  }
  assert.equal(blink[2], open[2])
  await page.clock.runFor(200)
  assert.deepEqual(await face(), open)
  await mascot.hover()
  await page.screenshot({ path: '/tmp/bbun-cursor.png' })
} finally {
  await browser.close()
}
