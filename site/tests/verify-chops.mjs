import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    for (const mode of [1, 2, 3, 4, 5, 6]) {
      await page.goto(base + '?bun=' + mode)
      const button = page.locator('#mascot')
      await button.locator('canvas').waitFor()
      await button.locator('img').evaluate((el) => el.decode())
      const { x, y, width: w, height: h } = await button.boundingBox()
      const center = [x + w / 2, y + h / 2]
      if (mode === 2 || mode === 5) {
        await page.mouse.move(x + w * 0.2, y + h * 0.3)
        await page.mouse.down()
        await page.mouse.move(x + w * 0.8, y + h * 0.7, { steps: 10 })
        await page.mouse.up()
      } else
        for (let i = 0; i < [0, 3, 0, 4, 5, 0, 4][mode]; i++) await page.mouse.click(...center)
      await page.waitForTimeout(mode === 5 ? 40 : 350)
      assert.equal(await button.locator('img').evaluate((el) => el.style.opacity), '0')
      const area = await button.locator('canvas').evaluate((el) => {
        const pixels = el.getContext('2d').getImageData(0, 0, el.width, el.height).data
        let count = 0
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 128) count++
        return count
      })
      assert.ok(area > 80000, 'Visible pixels: ' + area)
      await page.locator('.orbit').screenshot({ path: '/tmp/chop-' + width + '-' + mode + '.png' })
      assert.deepEqual(errors, [])
      if (mode === 1 || mode === 3 || mode === 6) {
        for (let i = 0; i < [0, 4, 0, 1, 0, 0, 2][mode]; i++) await page.keyboard.press('Enter')
        await page.waitForTimeout(1700)
        assert.equal(await button.locator('img').evaluate((el) => el.style.opacity), '1')
      }
      console.log(width, mode, 'passed')
    }
    await page.close()
  }
} finally {
  await browser.close()
}
