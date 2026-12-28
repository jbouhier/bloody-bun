import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
const browser = await launch()
try {
  for (const [os, agent, folder] of [
    ['Windows', '', 'windows/'],
    ['Linux', '', 'linux/'],
    ['macOS', '', ''],
    ['', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'windows/'],
    ['', 'Mozilla/5.0 (X11; Linux x86_64)', 'linux/'],
    ['', 'Mozilla/5.0 (Linux; Android 14)', ''],
    ['', 'Unknown', ''],
  ]) {
    const page = await browser.newPage()
    await page.addInitScript(
      ([os, agent]) => {
        Object.defineProperty(navigator, 'userAgentData', {
          value: os ? { platform: os } : undefined,
        })
        Object.defineProperty(navigator, 'userAgent', { value: agent })
      },
      [os, agent],
    )
    for (const route of ['?suite=package-bench#bench', 'results/?source=test#package-bench']) {
      await page.goto(base + route)
      await page.waitForURL(base + folder + route)
      assert.equal(
        await page.locator('.platforms').first().getAttribute('data-platform'),
        folder.slice(0, -1) || 'macos',
      )
    }
    await page.close()
  }
  console.log('Desktop detection and fallback passed')

  for (const width of [1300, 375]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    })
    await page.addInitScript((blocked) => {
      Object.defineProperty(navigator, 'userAgentData', { value: { platform: 'Linux' } })
      if (blocked)
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new Error('Blocked')
          },
        })
    }, width === 375)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(base + '#bench')
    await page.waitForURL(base + 'linux/#bench')
    await page.locator('#tab-package-bench').click()
    for (const [name, path] of [
      ['Windows', 'windows/'],
      ['Linux', 'linux/'],
      ['macOS', 'macos/'],
    ]) {
      await page.locator('#bench .platforms').getByText(name, { exact: true }).click()
      await page.waitForURL(base + path + '?suite=package-bench#bench')
      await page.locator('#panel-package-bench:not([hidden])').waitFor()
      assert.equal(await page.locator('#bench .platforms [aria-current]').textContent(), name)
      assert.equal(await page.locator('#race .platforms [aria-current]').textContent(), name)
      assert.equal(
        await page.locator('#panel-package-bench [download]').getAttribute('href'),
        new URL(base + (name === 'macOS' ? '' : path) + 'packages.json').pathname,
      )
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (name === 'Windows')
        await page.locator('#bench').screenshot({ path: '../build/bench-' + width + '.png' })
    }
    await page.goto(base + 'windows/results/')
    await page.waitForURL(base + 'windows/results/')
    await page.goto(base + 'results/')
    await page.waitForURL(base + (width === 375 ? 'linux/' : '') + 'results/')
    await page.goto(base + 'macos/#race')
    await page.locator('#race select').selectOption({ index: 2 })
    await page.locator('#race .platforms').getByText('Linux').click()
    await page.waitForURL(base + 'linux/?race=2#race')
    await page.waitForFunction(() => document.querySelector('#race select').selectedIndex === 2)
    await page.locator('#panel-bench .sources a:not([download])').click()
    await page.waitForURL(base + 'linux/results/#bench')
    await page.locator('.platforms').getByText('Windows').click()
    await page.waitForURL(base + 'windows/results/')
    assert.equal(await page.locator('.platforms [aria-current]').textContent(), 'Windows')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.goto(base + '#bench')
    await page.waitForURL(base + (width === 375 ? 'linux/' : 'windows/') + '#bench')
    assert.deepEqual(errors, [])
    await page.close()
    console.log(width, 'platform navigation passed')
  }
} finally {
  await browser.close()
}
