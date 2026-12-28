import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'
import { pauseMascotClock, startMascot } from './mascot-clock.mjs'

const browser = await launch()
const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await pauseMascotClock(page)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    for (const mode of [9, 10, 11, 12, 13, 14, 15, 16].filter(
      (m) => m >= Number(process.env.MIN_BUN || 9),
    )) {
      await startMascot(page, base + '?bun=' + mode)
      const canvas = page.locator('#mascot canvas')
      const button = page.locator('#mascot')
      await page.waitForFunction(
        () =>
          document.querySelector('#mascot canvas')?.getContext('2d').getImageData(318, 380, 1, 1)
            .data[3],
        null,
        { timeout: 4000 },
      )
      assert.equal(await page.locator('.gear').isVisible(), false)
      assert.equal(await canvas.evaluate((c) => c.height), 660)
      const shot = (state) =>
        page
          .locator('.orbit')
          .screenshot({ path: '/tmp/sim-' + width + '-' + mode + '-' + state + '.png' })
      await shot('a')
      await button.click()
      await page.clock.runFor(235)
      await shot('b')
      await page.clock.runFor(580)
      await shot('c')
      for (let i = 0; i < 3; i++) {
        await button.click()
        await page.clock.runFor(490)
      }
      await shot('d')
      assert.deepEqual(errors, [])
      console.log(width, mode, 'passed')
    }
    await page.close()
  }
} finally {
  await browser.close()
}
