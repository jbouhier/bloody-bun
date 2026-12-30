import assert from 'node:assert/strict'

import { launch, launchChromium } from '../browser.mjs'

const browser = await (process.env.CHROME_PATH ? launchChromium() : launch())
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    // Read the actual width and phase submitted to the GPU. The drawing
    // buffer is discarded after compositing, so late readPixels is unreliable.
    await page.addInitScript(() => {
      window.lines = []
      const proto = WebGL2RenderingContext.prototype
      const uniform = proto.uniform4f
      proto.uniform4f = function (location, width, height, extent, phase) {
        if (this.canvas.closest('#bench')) window.lines.push([Math.abs(extent / width), phase])
        return uniform.call(this, location, width, height, extent, phase)
      }
    })
    await page.goto(process.env.SITE_URL || 'http://127.0.0.1:4321/')
    await page.evaluate(() => document.fonts.ready)
    const tabs = page.locator('#bench [role=tab]')
    const panel = page.locator('#bench [role=tabpanel]:not([hidden])')
    const bars = panel.locator('.track-line')
    await page.locator('#bench').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
    for (const index of [0, 1, 1]) {
      if (index) await tabs.nth(index).click()
      await panel.locator('[data-rendered] canvas').waitFor({ timeout: 5000 })
      await page.waitForTimeout(950)
      const ratios = await bars.evaluateAll((els) => els.map((el) => Number(el.dataset.ratio)))
      const samples = await page.evaluate(() => window.lines.splice(0))
      assert.ok(samples.some(([v]) => v > 0 && v < ratios[0]))
      for (const [i, [value]] of samples.slice(-ratios.length).entries())
        assert.ok(Math.abs(value - ratios[i]) < 0.001)
      assert.equal(await page.locator('#bench canvas').count(), 1)
    }
    const pool = panel.locator('.corner-pool')
    const opacity = await pool.evaluate((el) => {
      const [cycle] = el.getAnimations()
      cycle.pause()
      const { duration, delay } = cycle.effect.getTiming()
      return [0.4, 0.82, 0.99].map((f) => {
        cycle.currentTime = delay + duration * (1 + f)
        return Number(getComputedStyle(el).opacity)
      })
    })
    assert.ok(opacity[0] < 0.01 && opacity[1] > 0.99 && opacity[2] < 0.1)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(await pool.evaluate((el) => el.getAnimations().length), 0)
    await tabs.last().click()
    await panel.locator('[data-rendered] canvas').waitFor()
    await page.waitForTimeout(150)
    const count = await page.evaluate(() => window.lines.length)
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(() => window.lines.length), count)
    await panel
      .locator('canvas')
      .evaluate((el) => el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await bars.first().waitFor({ state: 'visible', timeout: 2000 })
    const paths = await page
      .locator(':is(.chart,.track,.studio,.snippet) .runoff')
      .evaluateAll((els) => els.map((el) => el.getBBox().height))
    assert.ok(paths.length && paths.every((h) => h < 5))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log(width, 'benchmark motion passed')
    await page.close()
  }
} finally {
  await browser.close()
}
