import assert from 'node:assert/strict'
import { launchChromium } from '../browser.mjs'
import { pauseMascotClock, startMascot } from './mascot-clock.mjs'

const browser = await launchChromium()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(4500)
  await pauseMascotClock(page)
  await startMascot(page, process.env.SITE_URL || 'http://127.0.0.1:4321/')
  const button = page.locator('#mascot')
  const box = await button.boundingBox()
  async function sample(name, x, y) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y)
    await page.clock.runFor(480)
    assert.deepEqual(errors, [])
    await page.locator('.orbit').screenshot({ path: '/tmp/face-' + name + '.png' })
    return button.locator('canvas').evaluate((canvas) => {
      const g = canvas.getContext('2d')
      return [218, 407].map((center) => {
        const data = g.getImageData(center - 46, 310, 92, 104).data
        let sum = 0,
          n = 0,
          dark = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] < 50 && data[i + 3] > 240) dark++
          if (data[i] > 235 && data[i + 1] > 210 && data[i + 2] > 180) {
            sum += (i / 4) % 92
            n++
          }
        }
        return { x: sum / n, dark }
      })
    })
  }
  const idle = await sample('idle', -0.45, 0.6)
  const left = await sample('left', 0.02, 0.6)
  const right = await sample('right', 0.98, 0.6)
  const near = await sample('near', 0.52, 0.44)
  const rest = await sample('rest', -0.45, 0.6)
  console.log({ idle, left, right, near, rest })
  for (let i = 0; i < 2; i++) {
    assert.ok(right[i].x - left[i].x > 20)
    assert.ok(near[i].dark > idle[i].dark * 1.5)
    assert.deepEqual(idle[i], rest[i])
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.deepEqual(await sample('reduced', 0.5, 0.45), idle)
} finally {
  await browser.close()
}
