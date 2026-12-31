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
        ? '../foundry/studio.mjs'
        : name == 'RoundedBoxGeometry.js'
          ? '../foundry/node_modules/three/examples/jsm/geometries/' + name
          : '../foundry/node_modules/three/build/' + path.basename(name)
    return r.fulfill({
      contentType: 'application/javascript',
      body: (
        fs.readFileSync(file, 'utf8') + (name == 'scene.mjs' ? fs.readFileSync('../foundry/Factory.mjs', 'utf8')+'\n'+fs.readFileSync('capture.js','utf8') : '')
      ).replaceAll("from 'three'", "from '/three.module.js'"),
    })
  })
  const [film = "0", w = "480", a = '0', b = 960] = process.argv.slice(2)
  await page.goto('http://localhost/?w=' + w)
  await page.waitForFunction(() => window.frame !== undefined, null, { timeout: 6000 })
const cuts=[0,72,162,285,318,390,465,525,564,642,681,762,891,923]
for(let j=+film;j<cuts.length-1;j++){
 let dir='s'+j;fs.mkdirSync(dir,{recursive:true})
 let scene=await page.evaluate(([a,b])=>window.capture(a,b),cuts.slice(j,j+2))
 let n=scene.parts.length
 for(let k=0;k<n;k+=24){
 let data=await page.evaluate(k=>window.buffers.slice(k,k+24),k)
 data.forEach(([p,f],l)=>{fs.writeFileSync(dir+'/'+(k+l)+'p',Buffer.from(p,'base64'));fs.writeFileSync(dir+'/'+(k+l)+'f',Buffer.from(f,'base64'))})
 }
 fs.writeFileSync(dir+'/shot.json',JSON.stringify(scene));console.log(dir,n,scene.groups.length)
}
}finally{await browser.close()}
