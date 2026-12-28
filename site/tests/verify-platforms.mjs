import assert from 'node:assert/strict'
import { launch } from '../browser.mjs'

const base = process.env.SITE_URL || 'http://127.0.0.1:4321/'
const browser = await launch()
try {
  for (const width of [1300,375]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'})
    const errors = []
    page.on('pageerror', e=>errors.push(e.message))
    await page.goto(base+'#bench')
    await page.locator('#tab-package-bench').click()
    for (const [name,path] of [['Windows','windows/'],['Linux','linux/'],['macOS','']]) {
      await page.locator('#bench .platforms').getByText(name,{exact:true}).click()
      await page.waitForURL(base+path+'?suite=package-bench#bench')
      await page.locator('#panel-package-bench:not([hidden])').waitFor()
      assert.equal(await page.locator('#bench .platforms [aria-current]').textContent(),name)
      assert.equal(await page.locator('#race .platforms [aria-current]').textContent(),name)
      assert.equal(await page.locator('#panel-package-bench [download]').getAttribute('href'),new URL(base+path+'packages.json').pathname)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(name==='Windows') await page.locator('#bench').screenshot({path:'../build/bench-'+width+'.png'})
    }
    await page.locator('#race select').selectOption({index:2})
    await page.locator('#race .platforms').getByText('Linux').click()
    await page.waitForURL(base+'linux/?race=2#race')
    await page.waitForFunction(()=>document.querySelector('#race select').selectedIndex===2)
    await page.locator('#panel-bench .sources a:not([download])').click()
    await page.waitForURL(base+'linux/results/#bench')
    await page.locator('.platforms').getByText('Windows').click()
    await page.waitForURL(base+'windows/results/')
    assert.equal(await page.locator('.platforms [aria-current]').textContent(),'Windows')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    await page.close()
    console.log(width,'platform navigation passed')
  }
} finally { await browser.close() }
