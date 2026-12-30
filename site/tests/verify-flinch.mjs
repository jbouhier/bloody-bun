import assert from 'node:assert/strict'
import { launchChromium } from '../browser.mjs'
import { pauseMascotClock, startMascot } from './mascot-clock.mjs'

const browser = await launchChromium()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } })
  await pauseMascotClock(page)
  await startMascot(page, process.env.SITE_URL || 'http://127.0.0.1:4321/')
  // Land the cut just before the first scheduled blink.
  const now = await page.evaluate(() => performance.now())
  await page.clock.fastForward(Math.round(1000 * Math.PI - now) - 128)
  const button = page.locator('#mascot')
  const box = await button.boundingBox()
  const y = box.y + box.height * 0.77
  await page.mouse.move(box.x + 0.1 * box.width, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 1.25 * box.width, y, { steps: 10 })
  await page.mouse.up()
  const face = () =>
    button.locator('canvas').evaluate((c) => {
      const g = c.getContext('2d')
      return [218, 318, 407].map((x) => {
        const data = g.getImageData(x - 43, 300, 86, 135).data
        let cream = 0,
          dark = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > 235 && data[i + 1] > 210 && data[i + 2] > 180) cream++
          if (data[i] < 50 && data[i + 3] > 240) dark++
        }
        return { cream, dark }
      })
    })
  await page.clock.runFor(128)
  const cut = await face()
  await page.locator('.orbit').screenshot({ path: '/tmp/face-cut.png' })
  await page.clock.runFor(560)
  const recovered = await face()
  console.log({ cut, recovered })
  for (const eye of [0, 2]) {
    assert.equal(cut[eye].cream, 0)
    assert.ok(recovered[eye].cream > 25)
  }
  assert.ok(cut[1].dark > recovered[1].dark * 2)
  assert.ok(cut[1].cream > 100)
} finally {
  await browser.close()
}
