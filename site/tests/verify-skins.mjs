import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 950 })
    for (let i = 1; i <= 6; i++) {
      await page.goto(base + '?bun=' + i)
      await page.evaluate(() => document.fonts.ready)
      assert.equal(await page.locator('.switcher,[data-variant]').count(), 0)
      assert.equal(
        await page.locator('#mascot img').evaluate((img) => img.src),
        new URL('buns/' + i + '.svg', page.url()).href,
      )
      await page.locator('#mascot img').evaluate((el) => el.decode())
      await page.locator('.orbit').screenshot({ path: '/tmp/thick-' + width + '-' + i + '.png' })
      await page.locator('#mascot').click()
      assert.equal(await page.locator('.ouch').count(), 0)
    }
    console.log(width, 'checked')
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(base + '?bun=1')
  assert.equal(
    await page.locator('#mascot img').evaluate((img) => img.src),
    new URL('buns/1.svg', page.url()).href,
  )
  await page.locator('#mascot').click()
  assert.equal(await page.locator('.spray').count(), 0)
  assert.equal(
    await page.locator('.ink').evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  )
  assert.ok(await page.locator('.gear').evaluate((el) => el.getAnimations().length > 0))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
