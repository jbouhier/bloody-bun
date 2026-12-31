// Render an alternate product line, keeping the site's artwork and font files.
import {chromium} from '../../site/node_modules/playwright-core/index.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const claim=JSON.parse(fs.readFileSync('research/video/claim.json'))
assert(claim.flat.inputs===33 && claim.flat.runs.every(r=>r.bbun.status===0&&r.bbun.stdout===claim.expected&&r.node.stdout===claim.expected))
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'})
try {
 const page=await browser.newPage()
 const url=(type,p)=>'data:'+type+';base64,'+fs.readFileSync('site/'+p).toString('base64')
 const fonts=['anton','space-mono'].map(n=>url('font/woff2','node_modules/@fontsource/'+n+'/files/'+n+'-latin-400-normal.woff2'))
 const logo=url('image/svg+xml','public/bun.svg')
 const bytes=await page.evaluate(async ({fonts,logo})=>{
  const canvas=document.createElement('canvas')
  canvas.width=1920;canvas.height=1080
  const c=canvas.getContext('2d')
  const img=new Image()
  img.src=logo;await img.decode()
  for(const [i,f] of fonts.entries())document.fonts.add(await new FontFace('type'+i,'url('+f+')').load())
  await document.fonts.ready
  const g=c.createRadialGradient(960,525,14,960,540,1000)
  g.addColorStop(0,'#24191a');g.addColorStop(1,'#08080a')
  c.fillStyle=g;c.fillRect(0,0,1920,1080)
  c.drawImage(img,771,202,378,378*470/636)
  c.textAlign='center'
  for(const [i,line,px,y,color] of [[0,'BLOODY BUN',187,680,'#fff2dc'],[1,'33 TypeScript files. One JS bundle.',56,786,'#f5d5b2']]){
   c.font=px+'px type'+i;c.fillStyle=color
   if(!document.fonts.check(c.font,line)||c.measureText(line).width>1600)throw Error('type check failed')
   c.fillText(line,960,y)
  }
  return canvas.toDataURL().split(',')[1]
 },{fonts,logo})
 fs.writeFileSync('build/video-lab/card.png',Buffer.from(bytes,'base64'))
}finally{await browser.close()}
