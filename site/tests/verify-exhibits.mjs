import assert from 'node:assert/strict'
import { launch } from '../browser.mjs'

const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
const browser = await launch()
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({
      viewport: { width, height: 820 },
      reducedMotion: 'reduce',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(4500)
    await page.goto(base)
    const checkWidth = async () => {
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll('body *')]
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
          .map((e) => [e.tagName, e.id, e.className.toString(), e.getBoundingClientRect().right])
          .slice(0, 10),
      )
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        JSON.stringify(overflow),
      )
    }
    await page.screenshot({ path: '/tmp/orbit-home-' + width + '.png', fullPage: true })
    await checkWidth()
    await page.click('#pin')
    await page.click('#prune')
    assert.match(await page.innerText('#log'), /stays/)
    await page.selectOption('#limit', '3')
    await page.click('#send')
    assert.match(await page.innerText('#pool-state'), /6 completed · 3 connections · 3 reuses/)
    await page.focus('#deadline')
    await page.keyboard.press('Home')
    await page.click('#test')
    assert.match(await page.innerText('#result'), /Timed out/)
    await page.focus('#deadline')
    await page.keyboard.press('End')
    await page.click('#test')
    assert.match(await page.innerText('#result'), /Passed/)
    await page.fill('#raw', '<test> & "x"')
    const expected = '&lt;test&gt; &amp; &quot;x&quot;'
    assert.equal(await page.innerText('#encoded'), expected)
    await page.click('#try')
    await page.waitForSelector('.cm-content')
    await page.screenshot({ path: '/tmp/orbit-play-' + width + '.png' })
    await checkWidth()
    await page.click('#run')
    await page.waitForSelector('#idle', { state: 'hidden' })
    assert.equal((await page.innerText('#screen pre')).trimEnd(), expected)
    assert.deepEqual(errors, [])
    console.log(width, 'exhibits passed')
    await page.close()
  }
} finally {
  await browser.close()
}
