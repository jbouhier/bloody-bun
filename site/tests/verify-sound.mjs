import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

import { launchChromium } from '../browser.mjs'

const browser = await launchChromium()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.samples = []
    window.cues = []
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (output, ...args) {
      if (output === this.context.destination && this instanceof GainNode) {
        const tap = this.context.createScriptProcessor(1024, 1, 1)
        window.rate = this.context.sampleRate
        tap.onaudioprocess = (e) => window.samples.push(...e.inputBuffer.getChannelData(0))
        if (location.search === '?bun=1') connect.call(this, tap)
        else {
          // Approximate K-weighting on the measurement branch only.
          const high = this.context.createBiquadFilter(),
            shelf = this.context.createBiquadFilter()
          high.type = 'highpass'
          high.frequency.value = 38
          high.Q.value = -6
          shelf.type = 'highshelf'
          shelf.frequency.value = 1682
          shelf.gain.value = 4
          connect.call(this, high)
          high.connect(shelf).connect(tap)
        }
        connect.call(tap, output)
      }
      return connect.call(this, output, ...args)
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.cues.push(args[1])
      return start.apply(this, args)
    }
  })
  await page.goto(new URL('?bun=1', process.env.SITE_URL || 'http://127.0.0.1:4321/').href)
  assert.equal(
    await page.locator('#mascot img').evaluate((img) => img.src),
    new URL('buns/1.svg', page.url()).href,
  )
  assert.equal(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((r) => r.name.endsWith('/drips.wav')),
    ),
    false,
  )
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('#sound').textContent(), '')
  await page.click('#mascot')
  await page.waitForTimeout(1700)
  const first = await page.evaluate(() => window.cues.slice())
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(1800)
  const { samples, rate, cues } = await page.evaluate(() => ({
    samples: window.samples,
    rate: window.rate,
    cues: window.cues,
  }))
  console.log({ rate, cues, peak: samples.reduce((n, x) => Math.max(n, Math.abs(x)), 0) })
  writeFileSync('/tmp/bun-audition.f32', Buffer.from(Float32Array.from(samples).buffer))

  assert.ok(cues.every((offset) => offset === 0 || offset === 0.6))
  const [grab, click] = first
  const keyboard = cues[first.length]
  assert.equal(grab, 0)
  assert.equal(keyboard, 0.6 - click)
  assert.ok(samples.every((x) => Math.abs(x) < 0.25))
  assert.ok(samples.some((x) => Math.abs(x) > 0.01))
  await page.click('#sound')
  await page.click('#mascot')
  await page.waitForTimeout(500)
  assert.ok(
    await page.evaluate(() => window.samples.slice(-5000).every((x) => Math.abs(x) < 0.0001)),
  )
  await page.click('#sound')
  await page.waitForFunction(
    () => window.samples.slice(-5000).some((x) => Math.abs(x) > 0.001),
    null,
    {
      timeout: 2500,
    },
  )
  await page.goto(process.env.SITE_URL || 'http://127.0.0.1:4321/')
  await page.waitForSelector('#cleaver', { state: 'attached' })
  async function measure(target, ms = 950) {
    await page.evaluate(() => (window.samples.length = 0))
    await target.click()
    await page.waitForTimeout(ms)
    return page.evaluate(() => {
      const size = Math.round(window.rate * 0.4)
      let sum = 0,
        max = 0
      for (let i = 0; i < window.samples.length; i++) {
        sum += window.samples[i] ** 2
        if (i >= size) sum -= window.samples[i - size] ** 2
        max = Math.max(max, sum)
      }
      return 10 * Math.log10(max / size)
    })
  }
  const tabs = page.locator('#bench [role=tab]')
  const clicks = [await measure(tabs.nth(1)), await measure(tabs.first())]
  const chops = []
  for (let i = 0; i < 5; i++)
    chops.push(await measure(page.locator('#mascot'), i === 4 ? 1400 : 950))
  const playground = await measure(page.locator('#run'))
  const race = await measure(page.locator('#race .go'), 3400)
  console.log('Peak 400 ms weighted levels (dB)', { clicks, chops, playground, race })
  const reference = (clicks[0] + clicks[1]) / 2
  for (const level of [...clicks, ...chops, playground, race])
    assert.ok(Math.abs(level - reference) < 4)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
