import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage({ deviceScaleFactor: 0.65 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const width of [1300, 375]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of ['', 'play', 'results']) {
      await page.goto(
        (process.env.SITE_URL || 'http://127.0.0.1:4321/') + (route ? route + '/' : ''),
      )
      await page.waitForSelector('h1 .glob', { timeout: 4000 })
      await page.waitForTimeout(500)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: '/tmp/check-' + route + width + '.png' })
      if (route === '') {
        await page.locator('#playground').scrollIntoViewIfNeeded()
        await page.locator('#editor .cm-content').waitFor()
        await page.locator('#run').click()
        await page.waitForFunction(() =>
          document.querySelector('pre').textContent.includes('Hello'),
        )
        await page.screenshot({ path: '/tmp/check-studio' + width + '.png' })
        await page.locator('#install').scrollIntoViewIfNeeded()
        await page.evaluate(() =>
          scrollTo(
            0,
            document.querySelector('#install').getBoundingClientRect().top + scrollY - 10,
          ),
        )
        await page.waitForTimeout(300)
        await page.screenshot({ path: '/tmp/check-install' + width + '.png' })
      }
      const pool = page.locator('#reservoir')
      await pool.scrollIntoViewIfNeeded()
      await page.waitForTimeout(450)
      const level = () =>
        pool.evaluate((canvas) => {
          const { width, height } = canvas
          const rgba = canvas.getContext('2d').getImageData(0, 0, width, height).data
          let count = 0
          for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) count++
          return count / (width * height)
        })
      const before = await level()
      for (let k = 0; k < 5; k++) await pool.click()
      await page.waitForTimeout(900)
      assert.ok((await level()) > before + 0.07)
      if (!route) await page.screenshot({ path: '/tmp/check-pool' + width + '.png' })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      assert.equal(
        await page
          .locator('.blood-flow')
          .first()
          .evaluate((el) => el.getAnimations({ subtree: true }).length),
        0,
      )
      await page.emulateMedia({ reducedMotion: 'no-preference' })
    }
    console.log(width, 'passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
