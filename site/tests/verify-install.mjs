import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
const url = 'https://notacatco.github.io/bloody-bun/'
const builds = {
  windows: ['bbun-windows-x86_64.zip', `Invoke-RestMethod ${url}install.ps1 | Invoke-Expression`],
  linux: ['bbun-linux-x86_64.tar.gz', `curl -fsSL ${url}install | bash -s -- linux-x86_64`],
  macos: ['bbun-macos-arm64.tar.gz', `curl -fsSL ${url}install | bash -s -- macos-arm64`],
}
const browser = await launch()
async function check(page, target) {
  const [archive, command] = builds[target]
  await page.locator(`[data-target="${target}"][aria-pressed=true]`).waitFor()
  assert.equal(
    await page.locator('#binary').getAttribute('href'),
    'https://github.com/notacatco/bloody-bun/releases/latest/download/' + archive,
  )
  assert.equal(await page.locator('#installer').innerText(), command)
  assert.ok((await page.locator('#prompt').textContent()).includes(archive))
  assert.equal(
    await page.locator('#install-source').getAttribute('href'),
    new URL(target === 'windows' ? 'install.ps1' : 'install', base).pathname,
  )
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
}
try {
  for (const [platform, architecture, bitness, expected] of [
    ['Windows', 'x86', '64', 'windows'],
    ['Linux', 'x86', '64', 'linux'],
    ['macOS', 'arm', '64', 'macos'],
    ['Linux', 'arm', '64', null],
    ['Windows', 'arm', '64', null],
    ['Windows', 'x86', '32', null],
    ['macOS', 'x86', '64', null],
    ['Android', 'arm', '64', null],
    ['macOS', '', '', 'macos'],
  ]) {
    const width = platform === 'Windows' ? 375 : 1300
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.addInitScript(
      ([platform, architecture, bitness]) => {
        Object.defineProperty(navigator, 'userAgentData', {
          value: { platform, getHighEntropyValues: async () => ({ architecture, bitness }) },
        })
      },
      [platform, architecture, bitness],
    )
    await page.goto(base + '#install')
    if (expected) {
      await check(page, expected)
      if (!architecture) assert.match(await page.locator('#install-status').innerText(), /Confirm/)
      await page.locator('#install').screenshot({ path: '../build/install-' + width + '.png' })
    } else {
      assert.ok(await page.locator('#install-options').isHidden())
      assert.equal(await page.locator('[data-target][aria-pressed=true]').count(), 0)
    }
    for (const id of Object.keys(builds)) {
      await page.locator('[data-target=' + id + ']').click()
      await check(page, id)
    }
    await page.reload()
    await check(page, 'macos')
    await page.close()
  }
  console.log('OS, architecture, fallback, manual choice and persistence passed')
} finally {
  await browser.close()
}
