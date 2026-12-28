// Screenshot latency can exceed the burst or even the entire reset window.
// Advance physics in animation frames, independently of wall-clock time.
export async function pauseMascotClock(page) {
  const start = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: start })
  await page.clock.pauseAt(new Date(start.getTime() + 1000))
}

export async function startMascot(page, url) {
  await page.goto(url)
  await page.locator('#mascot canvas[data-bun]').waitFor()
  await page.waitForLoadState('networkidle')
  await page.clock.runFor(100)
}
