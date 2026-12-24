import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
const browser=await launch()
try {
for(const width of [1300,375]){
 const page=await browser.newPage({viewport:{width,height:900}})
 await page.goto('http://127.0.0.1:4321/')
 await page.evaluate(()=>document.fonts.ready)
 await page.waitForTimeout(850)
 await page.screenshot({path:'/tmp/bun-page-'+width+'.png',fullPage:true})
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.match(await page.locator("#command").innerText(),/^bbun /)
 assert.match(await page.locator("#installer").innerText(),/^curl -fsSL .+\/install \| bash$/)
 await page.locator('#sound').click()
 assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true')
 await page.locator('#mascot').click()
 assert.match(await page.locator('#command').innerText(),/typescript.ts/)
 await page.locator('[data-orbit="2"]').click()
 assert.match(await page.locator('#command').innerText(),/esm.mjs/)
 await page.locator('#sound').click()
 const out=page.locator('output').first()
 const initial=await out.textContent()
 await page.getByText('P95').click()
 assert.notEqual(initial,await out.textContent())
 await page.locator('summary').first().click()
 assert.ok(await page.locator('pre').first().isVisible())
 await page.locator('input').first().fill('80')
 assert.match(await page.locator('.trace-label output').first().innerText(),/Run 80/)
 await page.locator('#watch').click()
 await page.waitForFunction(()=>document.querySelector('video').currentTime>0,null,{timeout:3000})
 await page.keyboard.press('Escape')
 console.log(width,'passed')
}
} finally { await browser.close() }
