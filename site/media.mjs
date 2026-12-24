import {launch} from './browser.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const data=JSON.parse(readFileSync('public/results.json'))
const browser=await launch()
const encoded=file=>readFileSync(file).toString('base64')
try {
 const page=await browser.newPage()
 await page.setContent(`<style>
 @font-face{font-family:Anton;src:url(data:font/woff2;base64,${encoded('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2')})}
 @font-face{font-family:Space;src:url(data:font/woff2;base64,${encoded('node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff2')})}
 </style><canvas></canvas><img src="data:image/png;base64,${encoded('public/logo.png')}">`)
 await page.evaluate(async data=>{
  const logo=document.querySelector('img')
  await Promise.all([logo.decode(),document.fonts.load('100px Anton'),document.fonts.load('30px Space')])
  const c=document.querySelector('canvas'),g=c.getContext('2d')
  const red='#ef1c36',white='#fff5ed',black='#090808'
  const median=a=>{const s=a.toSorted((a,b)=>a-b);return ((s[49]+s[50])/2).toFixed(2)}
  window.draw=([w,h,t])=>{
   c.width=w;c.height=h
   g.fillStyle=black;g.fillRect(0,0,w,h)
   g.translate(w/2,h/2);g.scale(w/1280,w/1280)
   function text(s,x,y,size,color=white,font='Space',align='center'){
    g.fillStyle=color;g.font=size+'px '+font;g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y)
   }
   function mark(x,y,d){
    g.globalCompositeOperation='lighten';g.drawImage(logo,x-d/2,y-d/2,d,d);g.globalCompositeOperation='source-over'
   }
   const card=t<0
   if(card)t=0
   for(let j=0;j<7;j++){
    const rot=-.31+.045*Math.sin(t+j*.18)
    g.save();g.rotate(rot)
    g.strokeStyle='#5f1723';g.lineWidth=1
    const r=235+j*14
    g.beginPath();g.ellipse(0,0,815,r,0,0,Math.PI*2);g.stroke()
    const a=t*(.5+j*.07)+j*1.76
    g.fillStyle=red;g.beginPath();g.arc(815*Math.cos(a),r*Math.sin(a),j%3+2,0,7);g.fill();g.restore()
   }
   const scene=card?4:Math.floor(t/3)
   const p=t%3
   const ease=1-Math.pow(1-Math.min(1,p*2.8),4)
   if(!card)g.translate(0,(1-ease)*155)
   if(scene===0){
    mark(0,-55,290)
    text('WHAT IF BUN RAN ON BLOOD?',0,160,77,white,'Anton')
   }else if(scene===1){
    text('JAVASCRIPTCORE',0,-108,122,red,'Anton')
    text('+ A BLOOD CLI',0,35,122,white,'Anton')
    text('$ bun-blood -p "6 * 7"'.slice(0,Math.floor(24*p))+(p>1.3?'   42':'_'),0,175,33)
   }else if(scene===2){
    text(String(Math.floor(100*Math.min(p,1)))+' RUNS',0,-48,200,red,'Anton')
    text('6 scripts  ×  2 runtimes  ·  stdout checked',0,130,29)
   }else if(scene===3){
    text('MEDIAN STARTUP',0,-161,85,white,'Anton')
    const ms=data.results[0].samples.map(median)
    for(const [i,j] of [1,0].entries()){
      const y=-32+i*83
      text(j?'bun-blood':'Bun',-270,y,28,white,'Space','right')
      g.fillStyle=j?red:white;g.fillRect(-235,y-20,520*ms[j]/Math.max(...ms)*ease,40)
      text(ms[j]+' ms',330,y,28,white,'Space','left')
    }
    text(data.cpu+'  ·  process start to exit',0,166,24)
   }else{
    mark(-445,-62,255)
    text('BUN-BLOOD',132,-48,198,red,'Anton')
    text(card?'An experimental JavaScript CLI in Blood':'github.com/jbouhier/bun-blood',0,115,32)
   }
   return c.toDataURL().split(',')[1]
  }
 },data)
 const draw=async(...args)=>Buffer.from(await page.evaluate(a=>window.draw(a),args),'base64')
 for(const [name,w,h] of [['x',1600,900],['linkedin',1200,627]])writeFileSync('public/'+name+'.png',await draw(w,h,-1))
 const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart','public/trailer.mp4'],{stdio:['pipe','inherit','inherit']})
 const done=once(ff,'close')
 for(let i=0;i<360;i++)if(!ff.stdin.write(await draw(1280,720,i/24)))await once(ff.stdin,'drain')
 ff.stdin.end()
 if((await done)[0])throw Error('Video encode failed')
} finally {await browser.close()}
