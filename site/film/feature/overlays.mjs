import {page,browser} from '../foundry/browser.mjs'
import fs from 'node:fs'
const site='../../'
try{
 const uri=(mime,path)=>'data:'+mime+';base64,'+fs.readFileSync(site+path).toString('base64')
 const fonts=['anton','space-mono'].map(k=>uri('font/woff2','node_modules/@fontsource/'+k+'/files/'+k+'-latin-400-normal.woff2'))
 const svg=uri("image/svg+xml","public/bun.svg")
 const cards=await page.evaluate(async({fonts,svg})=>{
  let img=new Image();img.src=svg;await img.decode()
  for(let i=0;i<2;i++)document.fonts.add(await new FontFace('font'+i,'url('+fonts[i]+')').load())
  let a=document.createElement('canvas');a.width=1920;a.height=1080;let ctx=a.getContext('2d')
  return [true,false].map(words=>{
   const g=ctx.createRadialGradient(960,525,14,960,540,1000);g.addColorStop(0,'#24191a');g.addColorStop(1,'#08080a');ctx.fillStyle=g;ctx.fillRect(0,0,1920,1080)
   const w=words?378:534,h=w*470/636
   ctx.drawImage(img,960-w/2,words?202:540-h/2,w,h)
   if(words){
   ctx.textAlign='center';ctx.fillStyle='#fff2dc';ctx.font='187px font0';ctx.fillText('BLOODY BUN',960,680)
   ctx.font='44px font1';ctx.fillStyle='#f5d5b2';ctx.fillText('Bun, rewritten in Blood.',960,786)
   }
   return a.toDataURL()
  })
 },{fonts,svg})
 const save=(file,d)=>fs.writeFileSync(file,Buffer.from(d.split(',')[1],'base64'))
 save("training.png",cards[0]);save("wordless.png",cards[1])
 if(!process.env.CARDS){
 await page.addScriptTag({content:'const {sin,cos,exp,floor}=Math,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=clamp(x),x*x*(3-2*x));'+fs.readFileSync('effects.js','utf8')})
 for(let n=0;n<13;n++){
 let dir='s'+n,shot=JSON.parse(fs.readFileSync(dir+'/shot.json'))
 fs.mkdirSync(dir+'/air',{recursive:true})
 for(let j=0;j<shot.frames.length;j++){
 let d=await page.evaluate(args=>window.draw(...args),[shot.frames[j],j,shot.start+j])
 save(dir+'/air/'+String(j+1).padStart(4,'0')+'.png',d)
 }
 console.log('Overlay',n)
 }
 }
}finally{await browser.close()}
