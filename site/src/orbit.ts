import {impact,rush,tone} from './sound'
// Perspective rings and a click-triggered starburst.
const canvas=document.querySelector<HTMLCanvasElement>('#sky')!
const ctx=canvas.getContext('2d')!
const stage=canvas.parentElement!
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let w=0,h=0,phase=0,hoverX=0,hoverY=0,x=0,y=0,visible=false,frame=0
let seed=84
const random=()=> (seed=seed*16807%2147483647)/2147483647
const stars=Array.from({length:480},()=>[random(),random(),random(),random()])
const tau=Math.PI*2
const accent='#fe2a47'
const bursts:{angle:number,time:number,x:number,y:number,power:number}[]=[]
const mascot=stage.querySelector<HTMLButtonElement>('#mascot')!
const img=mascot.querySelector('img')!
mascot.setAttribute('aria-label','Toss the mascot. Drag to throw, arrow keys to launch, Enter to bounce.')
mascot.title='Drag and throw'
mascot.style.touchAction='none'
mascot.style.cursor='grab'
img.draggable=false
img.style.pointerEvents='none'
let px=0,py=0,vx=0,vy=0,previous=0,contact=0
let hold:{id:number,x:number,y:number,time:number,moved:boolean}|null=null
const trail:{x:number,y:number,time:number}[]=[]
const clamp=(v:number,k:number)=>Math.min(k,Math.max(-k,v))
function burst(power:number){
 if(!reduce.matches)bursts.push({angle:phase,time:performance.now(),x:px,y:py,power})
 if(bursts.length>12)bursts.shift()
 impact(power)
}
function step(t:number){
 let dt=Math.min(.05,(t-previous)/1000)
 previous=t
 if(reduce.matches){
   px=py=vx=vy=0;trail.length=bursts.length=0
 }else if(!hold){
   // Integrate in short steps so throws stay inside the stage on slow frames.
   const mx=w*.29,my=Math.max(0,h/2-w*.21)
   let hit=0
   while(dt>0){
     const d=Math.min(dt,1/120)
     const drag=Math.hypot(vx,vy)>w*.6?1.9:5.4
     vx-=(px*16+vx*drag)*d;vy-=(py*16+vy*drag)*d
     px+=vx*d;py+=vy*d
     if(Math.abs(px)>mx){px=clamp(px,mx);hit=Math.abs(vx);vx*=-.72}
     if(Math.abs(py)>my){py=clamp(py,my);hit=Math.max(hit,Math.abs(vy));vy*=-.72}
     dt-=d
   }
   if(hit>w*.35){contact=t;burst(Math.min(1,hit/w*.5))}
   if(Math.hypot(px,py,vx,vy)<.25)px=py=vx=vy=0
 }
 if(Math.hypot(vx,vy)>w*.35)trail.push({x:px,y:py,time:t})
 while(trail.length&&t-trail[0].time>230)trail.shift()
 mascot.style.transform='translate(-50%,-50%) translate('+px+'px,'+py+'px)'
 const squash=Math.max(0,1-(t-contact)/155)*.16
 img.style.scale=(1+squash)+' '+(1-squash)
}
function ellipse(a:number,r:number){
 const u=Math.cos(a)*r,v=Math.sin(a)*r*.51
 return [u*.91+v*.41,v*.91-u*.41]
}
function paint(t:number){
 if(!w)return
 step(t)
 const scale=w/560
 ctx.clearRect(0,0,w,h)
 ctx.save()
 ctx.translate(w/2,h/2)
 ctx.scale(scale,scale)
 x+=(hoverX-x)*.06;y+=(hoverY-y)*.06
 for(const [a,b,size,offset] of stars){
   const px=(a-.5)*560+x*14*size,py=(b-.5)*500+y*14*size
   const d=Math.hypot(px,py)
   ctx.globalAlpha=Math.max(0,Math.min(1,(263-d)/75))*(.5+.25*Math.sin(phase*3+offset*50))
   ctx.fillStyle=offset>.52?'#ff3952':'#f5d5cf'
   ctx.fillRect(px,py,size*2,size*2)
   if(size>.965){
     ctx.fillRect(px-4,py,10,1.2);ctx.fillRect(px,py-4,1.2,10)
   }
 }
 ctx.globalAlpha=1
 for(let j=0;j<3;j++){
   const radius=[168,218,270][j]
   ctx.beginPath()
   for(let k=0;k<=220;k++){
     const [px,py]=ellipse(k*tau/220,radius)
     ctx.lineTo(px,py)
   }
   ctx.setLineDash(j%2?[1,4]:[])
   ctx.strokeStyle=['#842331','#d14152','#a62c40'][j];ctx.lineWidth=1;ctx.stroke()
   for(let k=0;k<3;k++){
     const [px,py]=ellipse(phase*(.33-j*.051)+k*tau/3+j*3,radius)
     ctx.fillStyle=k?accent:'#ffd2cd'
     ctx.beginPath();ctx.arc(px,py,k?2:3,0,tau);ctx.fill()
   }
 }
 for(const point of trail){
   const life=1-(t-point.time)/230
   ctx.globalAlpha=life*.42
   ctx.strokeStyle=accent;ctx.lineWidth=3
   ctx.beginPath();ctx.arc(point.x/scale,point.y/scale,68*life+10,0,tau);ctx.stroke()
 }
 for(let i=bursts.length-1;i>=0;i--){
   const b=bursts[i],p=(t-b.time)/750
   if(p>1){bursts.splice(i,1);continue}
   ctx.globalAlpha=(1-p)*b.power
   for(let k=0;k<34;k++){
     const a=b.angle+k*2.4,r=96+(1-(1-p)**3)*(70+85*Math.sin(k*7)**2)
     ctx.fillStyle=k%4?accent:'#fff'
     ctx.fillRect(b.x/scale+Math.cos(a)*r*b.power,b.y/scale+Math.sin(a)*r*b.power,4-p*3,4-p*3)
   }
 }
 ctx.restore()
 stage.style.setProperty('--tilt',(x*9+clamp(vx/w*11,27))+'deg')
 stage.style.setProperty('--float',Math.sin(phase*1.5)*5+'px')
}
function tick(t:number){
 frame=0
 if(!visible || document.hidden)return
 if(!reduce.matches)phase=t/1000
 paint(t)
 if(!reduce.matches)frame=requestAnimationFrame(tick)
}
function start(){if(!frame)frame=requestAnimationFrame(tick)}
new ResizeObserver(()=>{
 w=canvas.clientWidth;h=canvas.clientHeight
 const d=Math.min(devicePixelRatio,2)
 canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0)
 start()
}).observe(stage)
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start()}).observe(stage)
document.addEventListener('visibilitychange',start)
reduce.addEventListener('change',start)
stage.onpointermove=e=>{
 const r=canvas.getBoundingClientRect()
 hoverX=(e.clientX-r.left)/w*2-1;hoverY=(e.clientY-r.top)/h*2-1
}
stage.onpointerleave=()=>{hoverX=0;hoverY=0}
function launch(dx:number,dy:number){
 if(reduce.matches){tone(360,740,.13);return}
 vx=dx*w;vy=dy*w
 burst(.8);rush(.37)
 img.animate([{scale:'1'},{scale:'.87'},{scale:'1.08'},{scale:'1'}],{duration:390})
}
mascot.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||hold||reduce.matches)return
 mascot.setPointerCapture(e.pointerId)
 hold={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,moved:false}
 vx=vy=0
 mascot.style.cursor='grabbing'
 tone(240,530,.12,.07)
}
mascot.onpointermove=e=>{
 if(!hold||e.pointerId!==hold.id)return
 const dx=e.clientX-hold.x,dy=e.clientY-hold.y
 if(!hold.moved&&Math.hypot(dx,dy)<4)return
 hold.moved=true
 const dt=Math.max(.006,(e.timeStamp-hold.time)/1000)
 vx=clamp(.35*vx+.65*dx/dt,w*3);vy=clamp(.35*vy+.65*dy/dt,w*3)
 px=clamp(px+dx,w*.29);py=clamp(py+dy,Math.max(0,h/2-w*.21))
 hold.x=e.clientX;hold.y=e.clientY;hold.time=e.timeStamp
}
mascot.onlostpointercapture=mascot.onpointercancel=mascot.onpointerup=e=>{
 if(!hold||e.pointerId!==hold.id)return
 const drag=hold.moved
 if(e.type!=='pointerup'||e.timeStamp-hold.time>95)vx=vy=0
 hold=null
 mascot.style.cursor='grab'
 if(e.type!=='pointerup')return
 if(drag){rush(.3);burst(.55)}
 else launch((Math.random()-.5)*2.5,-1.9)
}
mascot.onclick=e=>{if(!e.detail||reduce.matches)launch(.8,-1.9)}
mascot.onkeydown=e=>{
 const direction=({ArrowLeft:[-2.3,0],ArrowRight:[2.3,0],ArrowUp:[0,-2.3],ArrowDown:[0,2.3]} as Record<string,number[]>)[e.key]
 if(!direction||hold)return
 e.preventDefault()
 if(!e.repeat)launch(direction[0],direction[1])
}
