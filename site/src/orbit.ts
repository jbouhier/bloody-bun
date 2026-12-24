// Dotted perspective rings. An orbiting source file fires a trail when selected.
const canvas=document.querySelector<HTMLCanvasElement>('#sky')!
const ctx=canvas.getContext('2d')!
const stage=canvas.parentElement!
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let w=0,h=0,phase=0,hoverX=0,hoverY=0,x=0,y=0,visible=false,frame=0
let seed=84
const random=()=> (seed=seed*16807%2147483647)/2147483647
const stars=Array.from({length:480},()=>[random(),random(),random(),random()])
const buttons=[...stage.querySelectorAll<HTMLButtonElement>('[data-orbit]')]
const tau=Math.PI*2
const accent='#fe2a47'
const bursts:{angle:number,time:number}[]=[]
function ellipse(a:number,r:number){
 const u=Math.cos(a)*r,v=Math.sin(a)*r*.51
 return [u*.91+v*.41,v*.91-u*.41]
}
function paint(t:number){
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
 for(let j=0;j<4;j++){
   const radius=[131,169,216,270][j]
   ctx.beginPath()
   for(let k=0;k<=220;k++){
     const [px,py]=ellipse(k*tau/220,radius)
     ctx.lineTo(px,py)
   }
   ctx.setLineDash(j%2?[1,4]:[])
   ctx.strokeStyle=['#842331','#d14152','#742331','#d14152'][j];ctx.lineWidth=1;ctx.stroke()
   for(let k=0;k<3;k++){
     const [px,py]=ellipse(phase*(.33-j*.051)+k*tau/3+j*3,radius)
     ctx.fillStyle=k?accent:'#ffd2cd'
     ctx.beginPath();ctx.arc(px,py,k?2:3,0,tau);ctx.fill()
   }
 }
 for(let i=bursts.length-1;i>=0;i--){
   const b=bursts[i],p=(t-b.time)/750
   if(p>1){bursts.splice(i,1);continue}
   ctx.globalAlpha=1-p
   for(let k=0;k<34;k++){
     const a=b.angle+k*2.4,r=96+(1-(1-p)**3)*(70+85*Math.sin(k*7)**2)
     ctx.fillStyle=k%4?accent:'#fff'
     ctx.fillRect(Math.cos(a)*r,Math.sin(a)*r,4-p*3,4-p*3)
   }
 }
 ctx.restore()
 for(const [i,button] of buttons.entries()){
   const [a,b]=ellipse([3.15,4.8,.07,1.7][i],[212,255,235,265][i])
   button.style.transform='translate(-50%,-50%) translate('+a*scale+'px,'+b*scale+'px)'
 }
 stage.style.setProperty('--tilt',x*9+'deg')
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
stage.onclick=()=>{
 if(!reduce.matches)bursts.push({time:performance.now(),angle:phase})
}
