import { browser, page } from '../../foundry/browser.mjs'
import fs from 'node:fs'
const frames = JSON.parse(fs.readFileSync('data/set.json')).frames
try {
  await page.addScriptTag({
    content:
      'const {sin,cos,exp,floor}=Math,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=clamp(x),x*x*(3-2*x));' +
      fs.readFileSync('forge/atmos.js', 'utf8'),
  })
  for (let i = 0; i < 96; i++) {
    let d = await page.evaluate(([f, i]) => window.draw(f, i), [frames[i], i])
    fs.writeFileSync(
      'forge/air/' + String(i + 1).padStart(4, '0') + '.png',
      Buffer.from(d.split(',')[1], 'base64'),
    )
  }
} finally {
  await browser.close()
}
