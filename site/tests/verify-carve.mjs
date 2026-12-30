import assert from 'node:assert/strict'

import { launchChromium } from '../browser.mjs'

const browser = await launchChromium()
const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.stack || e.message))
    await page.addInitScript(() => {
      window.knockouts = 0
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (Math.abs(this.buffer?.duration - 1.2) < 0.01 && !args.length) window.knockouts++
        return start.apply(this, args)
      }
    })
    await page.goto(base)
    if ((await page.locator('#sound').getAttribute('aria-pressed')) === 'false')
      await page.click('#sound')
    const canvas = page.locator('#mascot canvas[data-bun="17"]')
    const button = page.locator('#mascot')
    await page.waitForFunction(
      () =>
        document.querySelector('#mascot canvas')?.getContext('2d').getImageData(318, 380, 1, 1)
          .data[3],
      null,
      { timeout: 5000 },
    )
    // Check the halftone texture against the SVG material map after each respawn.
    const checkLogo = async () => {
      // Double dough extends into both margins of the old silhouette.
      const edges = await canvas.evaluate((c) =>
        [24, 612].map((x) => c.getContext('2d').getImageData(x, 190 + 250, 1, 1).data[3]),
      )
      assert.deepEqual(edges, [255, 255])
      const matches = await canvas.evaluate(async (c) => {
        const logo = new Image()
        logo.src = document.querySelector('.logo img').src
        await logo.decode()
        const reference = document.createElement('canvas')
        reference.width = 636
        reference.height = 470
        const g = reference.getContext('2d')
        g.drawImage(logo, 0, 0, 636, 470)
        const expected = g.getImageData(306, 240, 24, 12).data
        const actual = c.getContext('2d').getImageData(306, 430, 24, 12).data
        return expected.every((value, i) => Math.abs(value - actual[i]) <= 2)
      })
      assert.ok(matches, 'Mascot should use the same artwork as the header logo')
    }
    await checkLogo()
    const shot = (state) =>
      page.locator('.orbit').screenshot({ path: '/tmp/bun17-' + width + '-' + state + '.png' })
    const alpha = (x, y) =>
      canvas.evaluate(
        (c, [x, y]) => c.getContext('2d').getImageData(x, y + 190, 1, 1).data[3],
        [x, y],
      )
    const overhead = () =>
      canvas.evaluate((c) =>
        c
          .getContext('2d')
          .getImageData(0, 0, 636, 190)
          .data.some((v, i) => i % 4 === 3 && v > 128),
      )
    assert.equal(await overhead(), false)
    const { x, y, width: w, height: h } = await button.boundingBox()
    // Start in the margin and finish beyond the expanded hit area.
    const right = x + w * 1.16,
      left = x - w * 0.35
    await page.mouse.move(right, y + h * 0.5)
    const knife = page.locator('#cleaver')
    assert.equal(await button.evaluate((el) => getComputedStyle(el).cursor), 'none')
    const checkTip = async (px, py) => {
      const box = await knife.boundingBox()
      assert.equal(Math.round(box.width), 64)
      assert.ok(Math.abs(box.x + 4 - px) < 1 && Math.abs(box.y + 44 - py) < 1)
    }
    await checkTip(right, y + h * 0.5)
    await page.mouse.down()
    await page.mouse.move(left, y + h * 0.5, { steps: 14 })
    await checkTip(left, y + h * 0.5)
    await page.waitForFunction(
      ({ x, y }) => {
        const c = document.querySelector('#slash')
        const d = c.width / innerWidth
        return c.getContext('2d').getImageData(x * d, y * d, 1, 1).data[3] > 0
      },
      { x: left + 5, y: y + h * 0.5 },
      { timeout: 1000 },
    )
    assert.equal(await knife.evaluate((el) => el.getAnimations().length), 0)
    await shot('a')
    await page.mouse.up()
    await page.waitForTimeout(270)
    await shot('b')
    await page.waitForTimeout(1500)
    await shot('c')
    assert.equal(await alpha(318, 235), 0)
    assert.equal(await alpha(318, 145), 255)
    await knife.evaluate((el) => {
      window.swings = 0
      const animate = el.animate.bind(el)
      el.animate = (...args) => {
        window.swings++
        return animate(...args)
      }
    })
    for (let i = 0; i < 4; i++) {
      await button.click()
      await page.waitForTimeout(550)
    }
    assert.equal(await page.evaluate(() => window.swings), 4)
    // The ghost is the only drawing left in the mascot framebuffer.
    const death = await canvas.evaluate((c) => {
      const pixels = c.getContext('2d').getImageData(0, 0, 636, 660).data
      let visible = 0,
        below = 0
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 128) continue
        visible++
        if (i >= 4 * 636 * 470) below++
      }
      return { visible, below }
    })
    assert.equal(death.below, 0)
    assert.ok(death.visible > 10000 && death.visible < 65000)
    await shot('d')
    assert.equal(await page.evaluate(() => window.knockouts), 1)
    await page.waitForTimeout(1000)
    await shot('e')
    await page.waitForTimeout(1150)
    await shot('f')
    assert.equal(await overhead(), false)
    assert.equal(await alpha(318, 235), 255)
    await checkLogo()
    // A bent stroke must cut at the corner while leaving its chord intact.
    await page.mouse.move(x + w * 0.25, y + h * 0.35)
    await page.mouse.down()
    await page.mouse.move(x + w * 0.5, y + h * 0.69, { steps: 12 })
    await page.mouse.move(x + w * 0.75, y + h * 0.35, { steps: 12 })
    await page.waitForTimeout(140)
    assert.equal(await alpha(318, 324), 0)
    assert.equal(await alpha(318, 165), 255)
    await page.mouse.up()
    await page.mouse.move(1, 1)
    assert.ok(await knife.isHidden())
    await page.waitForTimeout(1550)
    assert.equal(await alpha(318, 324), 0)
    await shot('curve')
    for (const selector of ['.intro h1', '.intro > p']) {
      const rect = await page.locator(selector).evaluate((el) => {
        const range = document.createRange()
        range.selectNodeContents(el.querySelector('strong') || el)
        return range.getClientRects()[0].toJSON()
      })
      await page.mouse.move(rect.x + 2, rect.y + rect.height / 2)
      await page.mouse.down()
      await page.mouse.move(rect.x + rect.width * 0.6, rect.y + rect.height / 2, { steps: 5 })
      await page.mouse.up()
      assert.ok((await page.evaluate(() => getSelection().toString())).trim().length > 1, selector)
    }
    await page.click('#watch')
    assert.ok(await page.locator('#trailer[open]').isVisible())
    assert.deepEqual(errors, [])
    console.log(width, 'carve passed')
    await page.close()
  }
} finally {
  await browser.close()
}
