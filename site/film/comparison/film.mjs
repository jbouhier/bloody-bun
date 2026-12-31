import { page, browser } from '../foundry/browser.mjs'
import fs from 'node:fs'
import path from 'node:path'
try {
  page.on('pageerror', (e) => console.error(e))
  page.on('console', (m) => console.log(m.text().slice(-900)))
  await page.route('**/*', (r) => {
    let name = new URL(r.request().url()).pathname.slice(1)
    if (!name)
      return r.fulfill({ contentType: 'text/html', body: '<script type=module src="/scene.mjs"></script>' })
    let file =
      name == 'scene.mjs'
        ? 'studio.mjs'
        : name == 'RoundedBoxGeometry.js'
          ? 'node_modules/three/examples/jsm/geometries/' + name
          : 'node_modules/three/build/' + path.basename(name)
    return r.fulfill({
      contentType: 'application/javascript',
      body: (
        fs.readFileSync(file, 'utf8') +
        (name == 'scene.mjs'
          ? fs.readFileSync(film + '.mjs', 'utf8') + '\n' + fs.readFileSync('air.mjs', 'utf8')
          : '')
      ).replaceAll("from 'three'", "from '/three.module.js'"),
    })
  })
  const [film = 'Shot', w = '1920', a = '0', b = 96] = process.argv.slice(2)
  await page.goto('http://localhost/?w=' + w)
  await page.waitForFunction(() => window.frame !== undefined, null, { timeout: 6000 })
  if (process.env.PACK) fs.writeFileSync('set.json', JSON.stringify(await page.evaluate(() => window.pack())))
  fs.mkdirSync('mist', { recursive: true })
  fs.mkdirSync(film, { recursive: true })
  for (let i = +a; i < +b; i += +(process.argv[6] || 1)) {
    const d = await page.evaluate((i) => window.frame(i / 24), i)
    fs.writeFileSync(film + '/' + String(i).padStart(3, '0') + '.jpg', Buffer.from(d.split(',')[1], 'base64'))
    const air = await page.evaluate((i) => window.atmos(i / 24), i)
    fs.writeFileSync('mist/' + String(i).padStart(3, '0') + '.png', Buffer.from(air.split(',')[1], 'base64'))
    if (i % 15 === 0) console.log(i)
  }
} finally {
  await browser.close()
}
