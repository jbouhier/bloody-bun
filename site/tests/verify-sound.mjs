import {launch} from '../browser.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const browser=await launch()
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  window.samples=[]
  window.cues=[]
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(output,...args){
   if(output===this.context.destination && this instanceof GainNode){
    const tap=this.context.createScriptProcessor(1024,1,1)
    window.rate=this.context.sampleRate
    tap.onaudioprocess=e=>window.samples.push(...e.inputBuffer.getChannelData(0))
    connect.call(this,tap)
    connect.call(tap,output)
   }
   return connect.call(this,output,...args)
  }
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   window.cues.push(args[1])
   return start.apply(this,args)
  }
 })
 await page.goto(new URL('?bun=1',process.env.SITE_URL||'http://127.0.0.1:4321/').href)
 assert.equal(await page.locator('#mascot img').evaluate(img=>img.src),new URL('buns/1.svg',page.url()).href)
 assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/drips.wav'))),false)
 assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true')
 assert.equal(await page.locator('#sound').textContent(),'')
 await page.click('#mascot')
 await page.waitForTimeout(1700)
 const first=await page.evaluate(()=>window.cues.slice())
 await page.keyboard.press('ArrowRight')
 await page.waitForTimeout(1800)
 const {samples,rate,cues}=await page.evaluate(()=>({samples:window.samples,rate:window.rate,cues:window.cues}))
 console.log({rate,cues,peak:samples.reduce((n,x)=>Math.max(n,Math.abs(x)),0)})
 writeFileSync('/tmp/bun-audition.f32',Buffer.from(Float32Array.from(samples).buffer))

 assert.ok(cues.every(offset=>offset===0||offset===.6))
 const [grab,click]=first
 const keyboard=cues[first.length]
 assert.equal(grab,0)
 assert.equal(keyboard,.6-click)
 assert.ok(samples.every(x=>Math.abs(x)<.25))
 assert.ok(samples.some(x=>Math.abs(x)>.01))
 await page.click('#sound')
 await page.click('#mascot')
 await page.waitForTimeout(500)
 assert.ok(await page.evaluate(()=>window.samples.slice(-5000).every(x=>Math.abs(x)<.0001)))
 await page.click("#sound")
 await page.waitForFunction(()=>window.samples.slice(-5000).some(x=>Math.abs(x)>.001),null,{timeout:2500})
 assert.deepEqual(errors,[])
}finally{await browser.close()}
