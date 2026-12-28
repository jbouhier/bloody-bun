import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { launch } from '../browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 850 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(process.env.SITE_URL || 'http://127.0.0.1:4321/')
  const go = page.locator('#race .go'),
    menu = page.locator('#race select')
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true')
  await go.click()
  assert.equal(await page.locator('#race .verdict').innerText(), 'Racing…')
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('#race .lane')].every(
        (l) => parseFloat(l.style.getPropertyValue('--pos')) > 0,
      ),
    null,
    { timeout: 500 },
  )
  await menu.selectOption({ index: 1 })
  assert.equal(await go.innerText(), 'Stop')
  assert.equal(await page.locator('#race .verdict').innerText(), 'Racing…')
  await page.locator('#race').screenshot({ path: '/tmp/bbun-race.png' })
  await go.click()
  assert.equal(await go.innerText(), 'Race ▶')
  await menu.selectOption({ index: 0 })
  await page.waitForFunction(() => document.querySelector('.winner'))
  await page.waitForFunction(() => document.querySelector('.verdict').innerText.includes(' wins'))
  assert.match(await page.locator('.verdict').innerText(), /^bbun wins/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('[data-sound]').click()
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
  await page.setViewportSize({ width: 360, height: 760 })
  let index = 0
  for (const file of ['results', 'packages', 'bundles', 'modules', 'escape-isolated']) {
    const data = JSON.parse(readFileSync(new URL('../public/' + file + '.json', import.meta.url)))
    for (const row of data.results) {
      await menu.selectOption({ index: index++ })
      assert.equal(await go.innerText(), 'Replay ↻')
      const vals = [row.samples.at(-1), row.samples[0]].map((a) => {
        a.sort((x, y) => x - y)
        return (a[49] + a[50]) / 2
      })
      const ns = ['modules', 'escape-isolated'].includes(file)
      assert.deepEqual(
        await page.locator('#race .time').allTextContents(),
        vals.map((x) => x.toFixed(ns ? 1 : 2) + (ns ? ' ns' : ' ms')),
      )
      assert.equal(
        await page.locator('.winner strong').textContent(),
        vals[0] < vals[1] ? 'bbun' : 'Bun',
      )
    }
  }
  assert.equal(index, await menu.locator('option').count())
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log(index, 'race cases passed')
} finally {
  await browser.close()
}
