import {launch} from '../browser.mjs'
import assert from 'node:assert/strict'
const browser=await launch()
try{
 const base=process.env.SITE_URL||'http://127.0.0.1:4321/'
 const page=await browser.newPage()
 const url=base+'docs/media/'
 await page.goto(url)
 const video=page.locator('article video')
 await video.waitFor({timeout:4000})
 assert.equal(await page.locator('article a[href$="#trailer"]').count(),0)
 const links=page.locator('article a[download]')
 assert.equal(await links.count(),9)
 const gif=await page.getByRole('link',{name:/preview[.]gif/}).evaluate(a=>a.href)
 const [archive]=await Promise.all([
  page.waitForEvent('download'),
  page.getByRole('link',{name:/Download all/}).click()
 ])
 assert.equal(archive.suggestedFilename(),'bloody-bun-media.zip')
 assert.equal(await archive.failure(),null)
 for(const width of [1440,1024,375,320]){
  await page.setViewportSize({width,height:800})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 assert.equal(await video.evaluate(v=>v.poster),gif)
 assert.equal(await page.evaluate(async src=>{
  const img=new Image()
  img.src=src
  await img.decode()
  return img.naturalWidth
 },gif),512)
 await video.evaluate(v=>{v.muted=true;v.textTracks[0].mode='showing'})
 await page.getByRole('button',{name:/Play trailer/}).click()
 await page.waitForFunction(()=>{const v=document.querySelector('video');return v.currentTime>0&&v.textTracks[0].cues?.length},null,{timeout:5000})
 assert.equal(page.url(),url)
 console.log('Media preview, inline playback and captions passed',url)
}finally{await browser.close()}
