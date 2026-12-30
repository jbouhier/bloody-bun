import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.goto(process.env.SITE_URL || 'http://127.0.0.1:4321/')
    await page.evaluate(() => document.fonts.ready)
    const tabs = page.locator('#bench [role=tab]')
    const panel = page.locator('#bench [role=tabpanel]:not([hidden])')
    const bars = panel.locator('.row').first().locator('.fill i')
    const ratios = () =>
      bars.evaluateAll((els) =>
        els.map(
          (el) =>
            el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width,
        ),
      )
    await page.locator('#bench').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
    for (const index of [0, 1, 1]) {
      if (index) await tabs.nth(index).click()
      await panel.locator('.flow').first().waitFor({ timeout: 2000 })
      await page.waitForTimeout(300)
      const moving = await ratios()
      assert.equal(moving.length, 1)
      assert.ok(
        moving.every((v) => v > 0 && v < 1),
        JSON.stringify(moving),
      )
      if (!index) await page.screenshot({ path: '/tmp/bbun-flow-' + width + '.png' })
      await page.waitForTimeout(850)
      assert.ok((await ratios()).every((v) => Math.abs(1 - v) < 0.001))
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
    assert.ok((await ratios()).every((v) => Math.abs(1 - v) < 0.001))
    assert.equal(
      await bars.evaluateAll(
        (els) => els.flatMap((el) => el.getAnimations({ subtree: true })).length,
      ),
      0,
    )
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
