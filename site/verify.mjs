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
 assert.equal(await page.locator('.hero .commands,.hero .snippet,[data-orbit]').count(),0)
 assert.equal(await page.locator('.intro h1').innerText(),'Bun in Blood.\nA fast JavaScript\nruntime & toolkit.')
 assert.ok(await page.locator('#agent').isVisible())
 assert.match(await page.locator('#prompt').innerText(),/skills\/bbun\/SKILL.md/)
 await page.locator('#install').evaluate(el=>el.scrollIntoView({behavior:'instant'}))
 const installLayout=()=>page.evaluate(()=>{
   const panel=document.querySelector('#install .install-panels>div:not([inert])')
   return [scrollY,panel.querySelector('code').getBoundingClientRect().top,...[...document.querySelectorAll('[data-mode]'),panel.querySelector('.snippet'),
     panel.querySelector('button'),panel.querySelector('a'),document.querySelector('#npm')].flatMap(el=>{
       const {x,y,height}=el.getBoundingClientRect()
       return [x,y,height]
     })]
 })
 const before=await installLayout()
 for(const mode of ['terminal','agent','terminal']){
   await page.locator(`[data-mode="${mode}"]`).click()
   assert.ok(await page.locator('#'+mode).isVisible())
   assert.ok(await page.locator('.install-panels>[inert]').isHidden())
   assert.deepEqual(await installLayout(),before,`Install layout shifted at ${width}px`)
 }
 assert.match(await page.locator("#installer").innerText(),/^curl -fsSL .+\/install \| bash$/)
 await page.locator('#sound').click()
 assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true')
 await page.locator('#mascot').click()
 assert.ok(await page.locator('#mascot img').evaluate(el=>matchMedia('(prefers-reduced-motion: reduce)').matches || el.getAnimations().length>0))
 await page.locator('#sound').click()
 for (const [id,source] of [['bench','results'],['package-bench','packages']]) {
   const data=await (await page.request.get('http://127.0.0.1:4321/'+source+'.json')).json()
   const rows=page.locator('#'+id+' summary')
   assert.equal(await rows.count(),data.results.length)
   let wins=0
   for (const [i,row] of data.results.entries()) {
     const times=row.samples.map(samples=>{
       assert.equal(samples.length,100)
       const sorted=samples.toSorted((a,b)=>a-b)
       return (sorted[49]+sorted[50])/2
     })
     if(times[1]<times[0]) wins++
     assert.deepEqual(await rows.nth(i).locator('output').allTextContents(),times.reverse().map(n=>n.toFixed(2)+' ms'))
   }
   assert.equal(await page.locator('#'+id+' aside mark').innerText(),wins+' of '+data.results.length)
 }
 for(const [id,precision] of [['module',1],['bundle',2]]){
   const data=await (await page.request.get('http://127.0.0.1:4321/'+id+'s.json')).json()
   const rows=page.locator('#'+id+'-bench tbody tr')
   assert.equal(await rows.count(),data.results.length)
   for(const [i,row] of data.results.entries()){
     assert.equal(await rows.nth(i).locator('th').innerText(),row.name)
     assert.deepEqual(await rows.nth(i).locator('td').allTextContents(),row.samples.map(a=>{
       a.sort((x,y)=>x-y)
       return ((a[49]+a[50])/2).toFixed(precision)
     }))
   }
 }
 const out=page.locator('output').first()
 const initial=await out.textContent()
 for(const [order,suffix] of [[1,''],[2,'-reverse'],[3,'-boundary'],[0,'-isolated']]){
   await page.locator('[data-order="'+order+'"]').click()
   const panel=page.locator('[data-profile="'+order+'"]')
   assert.ok(await panel.isVisible())
   assert.equal(await page.locator('[data-profile]:visible').count(),1)
   const html=await (await page.request.get('http://127.0.0.1:4321/escape'+suffix+'.json')).json()
   for(const row of html.results){
     const cells=panel.locator('tbody tr').filter({has:page.getByText(row.name,{exact:true})}).locator('td')
     assert.deepEqual(await cells.allTextContents(),row.samples.map(a=>{
       a.sort((x,y)=>x-y)
       return ((a[49]+a[50])/2).toFixed(1)
     }))
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 await page.locator('#bench').getByText('P95').click()
 await page.locator('[data-operation="1"]').click()
 assert.equal(await page.locator('#operation').innerText(),'bbun add is-odd@3.0.1')
 assert.equal(await page.locator('#package-bench summary').count(),5)
 await page.locator('#package-bench').getByText('MEAN').click()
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
