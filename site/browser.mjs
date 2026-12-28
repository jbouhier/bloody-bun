import { execFileSync } from 'node:child_process'

import { chromium } from 'playwright-core'

export function launch() {
  const executablePath =
    process.env.BLOOD_BROWSER_PATH ||
    execFileSync('mise', ['which', 'blood-browser'], { encoding: 'utf8' }).trim()
  return chromium.launch({ executablePath })
}

export function launchChromium() {
  const executablePath = process.env.CHROME_PATH
  if (!executablePath) {
    throw new Error(
      'Set CHROME_PATH in the [env] section of mise.local.toml to run optional Chromium tests.',
    )
  }
  return chromium.launch({ executablePath })
}
