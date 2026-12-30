import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 820 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(base + 'docs/compatibility/')
  await page.evaluate(() => document.fonts.ready)
  const menu = page.locator('aside nav')
  assert.deepEqual(await menu.locator('h2').allTextContents(), [
    'Start here',
    'Reference',
    'Benchmarks',
    'Internals',
    'Project',
  ])
  assert.equal(await menu.locator('a').first().innerText(), 'Getting started')
  const toc = page.locator('.sections')
  const article = page.locator('article')
  const links = toc.locator('a')
  assert.equal(await links.count(), await article.locator('h2').count())
  const box = await article.boundingBox()
  assert.ok((await toc.boundingBox()).x >= box.x + box.width)
  await page.screenshot({ path: '/tmp/bbun-docs-wide.png' })
  await links.nth(1).click()
  await page.waitForSelector('.sections a:nth-child(2)[aria-current="location"]', {
    timeout: 2500,
  })
  assert.equal(Math.round((await toc.boundingBox()).y), 24)
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await page.waitForSelector('.sections a:last-child[aria-current="location"]', { timeout: 2500 })
  const routes = await page
    .locator('nav[aria-label="Documentation"] a')
    .evaluateAll((links) => links.map((a) => a.href))
  for (const url of routes) {
    await page.goto(url)
    const current = await article.boundingBox()
    if (url === base + 'docs/media/') {
      const header = await page.locator('header.site-header').boundingBox()
      assert.equal(current.x, header.x)
      assert.equal(current.width, header.width)
      assert.equal(await page.locator('aside,.sections').count(), 0)
      continue
    }
    assert.equal(await menu.locator('[aria-current="page"]').evaluate((a) => a.href), url)
    assert.equal(current.x, box.x, url)
    assert.equal(current.width, box.width, url)
  }
  await page.goto(base + 'docs/compatibility/')
  for (const width of [1024, 375]) {
    await page.setViewportSize({ width, height: 820 })
    if (width === 375) {
      assert.ok(await toc.evaluate((el) => el.open))
      await page.goto(base + 'docs/compatibility/')
    }
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForSelector('article h1 + .sections:not([open])', { timeout: 2500 })
    await toc.locator('summary').click()
    assert.ok(await links.first().isVisible())
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    await links.first().click()
    assert.equal(new URL(page.url()).hash, await links.first().getAttribute('href'))
  }
  await page.goto(base + 'docs/packages/')
  assert.equal(await toc.count(), 0)
  assert.deepEqual(errors, [])
  console.log('Docs navigation passed')
} finally {
  await browser.close()
}
