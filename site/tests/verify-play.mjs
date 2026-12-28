import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const browser = await launch()
const native = process.argv.includes('--native')
try {
  const page = await browser.newPage({ viewport: { width: 1220, height: 810 } })
  page.setDefaultTimeout(5500)
  page.on('pageerror', (e) => console.error(e.message))
  const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
  await page.goto(new URL(process.argv.includes('--landing') ? '#playground' : 'play/', base).href)
  const editor = page.locator('.cm-content'),
    run = page.locator('#run'),
    out = page.locator('pre')
  const submit = async () => {
    await run.click()
    await page.waitForFunction(() => !document.querySelector('#idle').offsetWidth)
    return await out.innerText()
  }
  await editor.waitFor()
  const first = await submit()
  console.log(first.slice(0, 180))
  assert.match(first, /Hello, &lt;world&gt;!/)
  assert.match(await page.locator('#engine').innerText(), native ? /bbun .+local/ : /QuickJS/)
  await page.locator('#example').selectOption({ index: 1 })
  assert.match(await submit(), /Fastest warm/)
  await page.screenshot({ path: '/tmp/bbun-play-' + native + '.png', fullPage: true })
  await editor.fill('const value: string = "東京 & 🍒"\nconsole.log(value)')
  await page.locator('#share').click()
  await page.waitForFunction(() => location.hash.length > 1)
  await page.reload()
  await editor.waitFor()
  assert.ok(await page.locator('#idle').isVisible())
  assert.match(await submit(), /東京 & 🍒/)
  await editor.fill('throw new Error("oops")')
  assert.match(await submit(), /oops/)
  await editor.fill('while(true){}')
  assert.match(await submit(), /Stopped|timed out/)
  // Issue Stop before the worker can time out between automation commands.
  await run.evaluate((button) => {
    button.click()
    button.click()
  })
  assert.equal(await page.locator('#status').innerText(), 'Stopped')
  await page.setViewportSize({ width: 360, height: 780 })
  await page.locator('#example').selectOption({ index: 2 })
  await page.keyboard.press('Control+Enter')
  await page.waitForFunction(() => document.querySelector('pre').textContent.includes('✦'))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.screenshot({ path: '/tmp/bbun-play-mobile.png', fullPage: true })
  console.log(native ? 'native' : 'browser', 'passed')
} finally {
  await browser.close()
}
