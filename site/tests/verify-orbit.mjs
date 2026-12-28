import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(new URL('?bun=1', process.env.SITE_URL || 'http://127.0.0.1:4321/').href)
    await page.evaluate(() => document.fonts.ready)
    const mascot = page.locator('#mascot')
    await mascot.scrollIntoViewIfNeeded()
    await page.waitForTimeout(250)
    const box = await mascot.boundingBox(),
      stage = await page.locator('.orbit').boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + stage.width * 0.22, y - 25, { steps: 5 })
    await page.waitForFunction(
      (threshold) => document.querySelector('#mascot').getBoundingClientRect().x > threshold,
      box.x + stage.width * 0.15,
      { timeout: 1500 },
    )
    await page.mouse.up()
    await page.waitForTimeout(240)
    assert.ok((await mascot.boundingBox()).x < box.x + stage.width * 0.22)
    await mascot.focus()
    await page.keyboard.press('ArrowLeft')
    await page.waitForTimeout(120)
    assert.ok((await mascot.boundingBox()).x < box.x)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(150)
    await mascot.click()
    assert.ok(Math.abs((await mascot.boundingBox()).x - box.x) < 1)
    assert.deepEqual(errors, [])
    await page.close()
    console.log(width, 'orbit passed')
  }
} finally {
  await browser.close()
}
