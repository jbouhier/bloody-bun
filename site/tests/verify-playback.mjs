import assert from 'node:assert/strict'

import { launchChromium } from '../browser.mjs'

const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
const browser = await launchChromium()
try {
  for (const width of [1300, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.goto(base)
    await page.locator('.hero #watch').click()
    await page.waitForFunction(() => document.querySelector('video').currentTime > 0, null, {
      timeout: 3000,
    })
    await page.close()
  }

  const page = await browser.newPage()
  const url = base + 'docs/media/'
  await page.goto(url)
  const video = page.locator('article video')
  await video.evaluate((v) => {
    v.muted = true
    v.textTracks[0].mode = 'showing'
  })
  await page.getByRole('button', { name: /Play trailer/ }).click()
  await page.waitForFunction(
    () => {
      const v = document.querySelector('video')
      return v.currentTime > 0 && v.textTracks[0].cues?.length
    },
    null,
    { timeout: 5000 },
  )
  assert.equal(page.url(), url)
  console.log('Trailer playback and captions passed')
} finally {
  await browser.close()
}
