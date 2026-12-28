import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage()
  for (const width of [3440, 2560, 1920, 1300, 860, 375, 320]) {
    await page.setViewportSize({ width, height: 900 })
    let home, bodySize, sectionSize
    for (const route of ['', 'docs/', 'docs/benchmarks/']) {
      await page.mouse.move(0, 0)
      await page.goto((process.env.SITE_URL || 'http://127.0.0.1:4321/') + route)
      await page.evaluate(() => document.fonts.ready)
      const dims = await page.evaluate(() =>
        ['header', 'header .logo', 'header nav a', 'header nav a+a', '#sound', 'main'].map(
          (sel) => {
            const el = document.querySelector(sel),
              r = el.getBoundingClientRect()
            return sel === 'main'
              ? [r.x, r.width]
              : [r.x, r.y, r.width, r.height, getComputedStyle(el).color]
          },
        ),
      )
      const size = (selector) =>
        page
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).fontSize)
      if (!route) {
        home = dims
        assert.equal(dims[0][0], dims[5][0])
        assert.equal(dims[0][2], dims[5][1])
        if (width >= 1300)
          assert.ok(Math.abs(dims[5][1] - Math.min(width * 0.92, 1200 + width * 0.22, 1840)) < 1)
        bodySize = await size('.hero p')
        sectionSize = await size('#bench h2')
        for (const selector of ['#install p:not(#install-status)', '#race p', '#bench p'])
          assert.equal(await size(selector), bodySize)
      } else {
        assert.deepEqual(dims, home)
        assert.equal(await size('article p'), bodySize)
        assert.equal(await size('article h2'), sectionSize)
        assert.equal(await size(route === 'docs/' ? 'article code' : 'article table'), bodySize)
        assert.ok(parseFloat(await size('aside nav a')) >= 16)
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
      await page.click('#sound')
      assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false')
    }
    console.log(width, 'header passed')
  }
} finally {
  await browser.close()
}
