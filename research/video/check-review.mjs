import {chromium} from '../../site/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'})
try {
const page=await browser.newPage({viewport:{width:1320,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
await page.goto(new URL('review.html', import.meta.url).href)
async function ready(duration) {
  await page.waitForFunction(d=>document.querySelector('video').duration===d&&document.querySelector('video').readyState>=2,duration,{timeout:6000})
}
await ready(22)
await page.locator('video').evaluate(v=>v.textTracks[0].mode='hidden')
await page.waitForFunction(()=>document.querySelector('video').textTracks[0].cues?.length===8,undefined,{timeout:3000})
await page.screenshot({path:'build/video-lab/desktop.png'})
await page.selectOption('#card','share')
await ready(22)
for(const name of ['training','wordless']) {
  await page.click('[data-id="'+name+'"]')
  await ready(40)
  await page.getByText('Stop switch',{exact:true}).first().click()
  for(const val of ['original','timing','current']){
    await page.selectOption('#mix',val)
    await ready(40)
    await page.waitForFunction(()=>!document.querySelector('video').seeking)
    assert.equal(Math.floor(await page.locator('video').evaluate(v=>v.currentTime*24)),540)
  }
  await page.click('#next')
  await page.waitForFunction(()=>!document.querySelector('video').seeking)
  assert.equal(Math.floor(await page.locator('video').evaluate(v=>v.currentTime*24)),541)
}
await page.setViewportSize({width:390,height:844})
await page.screenshot({path:'build/video-lab/mobile.png',fullPage:true})
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=390 && [...document.images].every(i=>i.naturalWidth>0)))
assert.equal(await page.locator('#err').textContent(),'')
assert.deepEqual(errors,[])
console.log('Passed. Eight sources, two layouts, captions, frame step and mix switching.')
} finally {await browser.close()}
