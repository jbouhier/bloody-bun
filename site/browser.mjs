import { chromium } from 'playwright-core'
export const launch = () => chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
})
