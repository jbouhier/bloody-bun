import assert from 'node:assert/strict'

import { launch } from '../browser.mjs'

const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
const browser = await launch()
try {
  const player = await browser.newPage()
  await player.goto(base + '#trailer')
  await player.locator('#trailer[open]').waitFor({ timeout: 5000 })
  // Resize with the dialog open, including phone and tablet rotation.
  for (const [width, height] of [
    [3440, 1440],
    [2560, 1080],
    [1920, 1080],
    [1366, 768],
    [768, 1024],
    [1024, 768],
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
  ]) {
    await player.setViewportSize({ width, height })
    const frame = await player.locator('#trailer video').boundingBox()
    const close = await player.locator('#trailer button').boundingBox()
    const size = width + 'x' + height
    assert.ok(Math.abs(frame.width - (frame.height * 16) / 9) < 1, size)
    assert.ok(Math.abs(frame.x * 2 + frame.width - width) < 1, size)
    assert.ok(frame.x >= 0 && frame.y + frame.height <= height + 0.1, size)
    assert.ok(close.y >= 0 && close.y + close.height <= frame.y + 0.1 && close.height >= 44, size)
    assert.ok(
      frame.width <= 1920 && frame.width >= 0.9 * Math.min(1920, width, ((height - 44) * 16) / 9),
      size,
    )
  }
  await player.close()
  for (const width of [1300, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.goto(base + '#trailer')
    await page.locator('dialog[open]').waitFor({ timeout: 5000 })
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await page.waitForURL(base)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(850)
    await page.screenshot({
      path: '../build/screenshots/bun-page-' + width + '.png',
      fullPage: true,
    })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.equal(await page.locator('.hero #install .snippet:visible').count(), 1)
    assert.equal(await page.locator('.intro h1').innerText(), 'BLOODY BUN')
    await page.locator('[data-target="macos"]').click()
    assert.ok(await page.locator('#terminal').isVisible())
    assert.match(await page.locator('#prompt').textContent(), /bbun-macos-arm64/)
    await page.locator('#install').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
    const installLayout = () =>
      page.evaluate(() => {
        const panel = document.querySelector('#install .install-panels>div:not([inert])')
        return [
          scrollY,
          panel.querySelector('code').getBoundingClientRect().top,
          ...[
            ...document.querySelectorAll('[data-mode]'),
            panel.querySelector('.snippet'),
            panel.querySelector('button'),
            panel.querySelector('a'),
            document.querySelector('#npm'),
          ].flatMap((el) => {
            const { x, y, height } = el.getBoundingClientRect()
            return [x, y, height]
          }),
        ]
      })
    const before = await installLayout()
    for (const mode of ['agent', 'terminal', 'agent', 'terminal']) {
      await page.locator(`[data-mode="${mode}"]`).click()
      assert.ok(await page.locator('#' + mode).isVisible())
      assert.ok(await page.locator('.install-panels>[inert]').isHidden())
      assert.deepEqual(await installLayout(), before, `Install layout shifted at ${width}px`)
    }
    assert.match(
      await page.locator('#installer').innerText(),
      /^curl -fsSL .+\/install \| bash -s -- macos-arm64$/,
    )
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true')
    await page.locator('#sound').click()
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
    await page.locator('#mascot').click()
    assert.equal(await page.locator('#mascot canvas').getAttribute('data-bun'), '17')
    await page.locator('#sound').click()
    await page.locator('[data-operation="1"]').click()
    assert.equal(await page.locator('#operation').innerText(), 'bbun add is-odd@3.0.1')
    await page.locator('#watch').click()
    await page.locator('#trailer[open]').waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    const tabs = page.getByRole('tab')
    assert.equal(await tabs.count(), 5)
    for (const [i, file] of [
      'results',
      'packages',
      'bundles',
      'modules',
      'escape-isolated',
    ].entries()) {
      await tabs.nth(i).click()
      const panel = page.getByRole('tabpanel')
      assert.equal(await panel.count(), 1)
      const data = await (await page.request.get(base + file + '.json')).json()
      const rows = panel.locator('.row')
      assert.equal(await rows.count(), data.results.length)
      for (const [j, row] of data.results.entries()) {
        const times = [row.samples.at(-1), row.samples[0]].map((samples) => {
          const sorted = samples.toSorted((a, b) => a - b)
          return (sorted[49] + sorted[50]) / 2
        })
        const [bbun, bun] = times
        const ratio = bbun < bun ? bun / bbun : bbun / bun
        const label =
          bbun === bun
            ? 'Same time'
            : ratio < 1.005
              ? 'Within 0.5%'
              : ratio.toFixed(2) + (bbun < bun ? '× faster' : '× slower')
        assert.equal(await rows.nth(j).locator('strong').innerText(), label)
        const fill = await rows
          .nth(j)
          .locator('.fill')
          .evaluate((el) => parseFloat(el.style.width))
        assert.ok(Math.abs(fill - 100 / ratio) < 0.001)
        assert.deepEqual(
          await rows.nth(j).locator('.reading > span').allTextContents(),
          times.map(
            (v, k) =>
              (k ? 'Bun ' : 'bbun ') + (i < 3 ? v.toFixed(2) + ' ms' : v.toFixed(1) + ' ns'),
          ),
        )
      }
      assert.equal(await panel.locator('mark').count(), 0)
      assert.equal(
        await panel.locator('[download]').evaluate((a) => a.href),
        new URL(file + '.json', base).href,
      )
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (i === 0 || i === 4)
        await page
          .locator('#bench')
          .screenshot({ path: '../build/screenshots/bbun-' + width + '-' + i + '.png' })
    }
    await tabs.last().press('ArrowRight')
    assert.equal(await tabs.first().getAttribute('aria-selected'), 'true')
    assert.equal(await page.locator('header nav a[href^="#"]').count(), 0)
    assert.deepEqual(await page.locator('header nav a').allTextContents(), [
      'Play',
      'Docs',
      'GitHub',
    ])
    await page.locator('header nav').getByText('Docs', { exact: true }).click()
    const docs = page.locator('aside details')
    if (!(await docs.evaluate((el) => el.open))) await docs.locator('summary').click()
    await docs.getByText('Results', { exact: true }).click()
    await page.waitForURL('**/docs/benchmarks/')
    await page.locator('article').getByText('Runtime', { exact: true }).click()
    await page.waitForURL('**/results/#bench')
    for (const [id, source] of [
      ['bench', 'results'],
      ['package-bench', 'packages'],
    ]) {
      const data = await (await page.request.get(base + source + '.json')).json()
      const rows = page.locator('#' + id + ' summary')
      assert.equal(await rows.count(), data.results.length)
      let wins = 0
      for (const [i, row] of data.results.entries()) {
        const times = row.samples.map((samples) => {
          assert.equal(samples.length, 100)
          const sorted = samples.toSorted((a, b) => a - b)
          return (sorted[49] + sorted[50]) / 2
        })
        if (times[1] < times[0]) wins++
        assert.deepEqual(
          await rows.nth(i).locator('output').allTextContents(),
          times.reverse().map((n) => n.toFixed(2) + ' ms'),
        )
      }
      assert.equal(
        await page.locator('#' + id + ' aside mark').innerText(),
        wins + ' of ' + data.results.length,
      )
    }
    for (const [id, precision] of [
      ['module', 1],
      ['bundle', 2],
    ]) {
      const data = await (await page.request.get(base + id + 's.json')).json()
      const rows = page.locator('#' + id + '-bench tbody tr')
      assert.equal(await rows.count(), data.results.length)
      for (const [i, row] of data.results.entries()) {
        assert.equal(await rows.nth(i).locator('th').innerText(), row.name)
        assert.deepEqual(
          await rows.nth(i).locator('td').allTextContents(),
          row.samples.map((a) => {
            a.sort((x, y) => x - y)
            return ((a[49] + a[50]) / 2).toFixed(precision)
          }),
        )
      }
    }
    const runtime = await (await page.request.get(base + 'results.json')).json()
    const roundTrip = runtime.results.find((row) => row.name === 'JSON round trip')
    assert.ok(roundTrip.code.includes('length:25000'))
    assert.equal(roundTrip.expected.trim(), '3898291333121')
    const sort = runtime.results.find((row) => row.name === 'Numeric sort')
    assert.ok(sort.code.includes('length:50000'))
    assert.equal(sort.expected.trim(), '32123')
    const regex = runtime.results.find((row) => row.name === 'Regular expressions')
    const map = runtime.results.find((row) => row.name === 'Map lookups')
    assert.ok(regex.code.includes('.repeat(50000)'))
    assert.equal(regex.expected.trim(), '100000')
    assert.ok(map.code.includes('i<100000'))
    assert.equal(map.expected.trim(), '333328333350000')
    const out = page.locator('output').first()
    const initial = await out.textContent()
    for (const [order, suffix] of [
      [1, ''],
      [2, '-reverse'],
      [3, '-boundary'],
      [0, '-isolated'],
    ]) {
      await page.locator('[data-order="' + order + '"]').click()
      const panel = page.locator('[data-profile="' + order + '"]')
      assert.ok(await panel.isVisible())
      assert.equal(await page.locator('[data-profile]:visible').count(), 1)
      const html = await (await page.request.get(base + 'escape' + suffix + '.json')).json()
      for (const row of html.results) {
        const cells = panel
          .locator('tbody tr')
          .filter({ has: page.getByText(row.name, { exact: true }) })
          .locator('td')
        assert.deepEqual(
          await cells.allTextContents(),
          row.samples.map((a) => {
            a.sort((x, y) => x - y)
            return ((a[49] + a[50]) / 2).toFixed(1)
          }),
        )
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    await page.locator('#bench').getByText('P95').click()
    assert.equal(await page.locator('#package-bench summary').count(), 5)
    await page.locator('#package-bench').getByText('MEAN').click()
    assert.notEqual(initial, await out.textContent())
    await page.locator('summary').first().click()
    assert.ok(await page.locator('pre').first().isVisible())
    await page.locator('input').first().fill('80')
    assert.match(await page.locator('.trace-label output').first().innerText(), /Run 80/)
    console.log(width, 'passed')
  }
} finally {
  await browser.close()
}
