import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'
import { pauseMascotClock, startMascot } from './mascot-clock.mjs'

const browser = await launch()
const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    await pauseMascotClock(page)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    for (const mode of [7, 8]) {
      await startMascot(page, base + '?bun=' + mode)
      const canvas = page.locator('#mascot canvas[data-bun]')
      const area = () =>
        canvas.evaluate((el) => {
          const data = el.getContext('2d').getImageData(0, 0, 636, 470).data
          let n = 0
          for (let i = 3; i < data.length; i += 4) if (data[i]) n++
          return n
        })
      await page.waitForFunction(
        () =>
          document.querySelector('#mascot canvas')?.getContext('2d').getImageData(320, 180, 1, 1)
            .data[3],
        null,
        { timeout: 5000 },
      )
      assert.equal(await page.locator('#mascot img,.ouch').count(), 0)
      assert.ok((await area()) > 160000)
      const screenshot = (state) =>
        page
          .locator('.orbit')
          .screenshot({ path: '/tmp/blood-' + width + '-' + mode + '-' + state + '.png' })
      await screenshot('idle')
      const button = page.locator('#mascot')
      await button.click({ clickCount: 3 })
      await page.clock.runFor(550)
      await screenshot('split')
      assert.equal(
        await canvas.evaluate((el) => el.getContext('2d').getImageData(318, 180, 1, 1).data[3]),
        0,
      )
      await button.click({ clickCount: 2 })
      await page.clock.runFor(650)
      assert.ok((await area()) < 155000)
      await screenshot('burst')
      await page.clock.runFor(1000)
      assert.ok((await area()) > 160000)
      assert.deepEqual(errors, [])
      console.log(width, mode, 'passed')
    }
    await page.close()
  }
} finally {
  await browser.close()
}
