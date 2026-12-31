import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
try {
  const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
  const page = await browser.newPage()
  const url = base + 'docs/media/'
  await page.goto(url)
  const video = page.locator('article video')
  await video.waitFor({ timeout: 4000 })
  assert.equal(await page.locator('article a[href$="#trailer"]').count(), 0)
  const links = page.locator('article a[download]')
  assert.equal(await links.count(), 16)
  const gif = await page.getByRole('link', { name: /preview[.]gif/ }).evaluate((a) => a.href)
  const [archive] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: /Download all/ }).click(),
  ])
  assert.equal(archive.suggestedFilename(), 'bloody-bun-media.zip')
  assert.equal(await archive.failure(), null)
  for (const width of [1440, 1024, 375, 320]) {
    await page.setViewportSize({ width, height: 800 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert.equal(await video.evaluate((v) => v.poster), base + 'poster.png')
  assert.equal(await page.locator('#mascot img').evaluate((img) => img.src), gif)
  assert.equal(
    await page.evaluate(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      return img.naturalWidth
    }, gif),
    512,
  )
  console.log('Media preview and downloads passed', url)
} finally {
  await browser.close()
}
