import {loadKnockout,knockout} from './sound'
// Blood owns the framebuffer. The host forwards input and presents RGBA frames.
type Renderer = WebAssembly.Exports & {
 memory: WebAssembly.Memory
 __wasm_call_ctors: ()=>void
 blood_alloc: (bytes:number,alignment:number)=>number
 knife: (ptr:number,length:number)=>void
 carve: (ptr:number,length:number,state:number,capacity:number,time:number,serial:number,points:number,size:number,preview:number,reduced:number)=>number
 simulate: (ptr:number,length:number,state:number,capacity:number,mode:number,time:number,serial:number,aim:number,drag:number,lift:number,reduced:number)=>void
 render: (ptr:number,length:number,mode:number,time:number,age:number,hits:number,reduced:number)=>void
}
export function wasmMascot(button:HTMLButtonElement,canvas:HTMLCanvasElement,reduce:MediaQueryList,wake:()=>void){
 const mode=Number(canvas.dataset.bun)
 const simulation=mode>=9
 const hint=mode===17?'Slice me!':['Squish me!','Smash me!','Chop me!','Pierce me!','Slice me!','Split me!'][mode-7]??'Chop me!'
 button.closest('.orbit')!.querySelector('.hint span')!.textContent=hint
 button.title=mode===17?'Click to chop, drag to slice':mode===9||mode>=13?'Click to chop, drag to stretch':simulation?'Click to chop':'Drag to throw'
 button.setAttribute('aria-label',hint+' Enter to chop. '+button.title)
 const ctx=canvas.getContext('2d')!
 const count=canvas.width*canvas.height
 let engine:Renderer,ptr:number,frame:ImageData
 let hits=0,last=-10000,timer=0
 const capacity=mode===17?610200:28000+(mode>=13?636*470:0)
 let previewing=false,points=0
 let path=[318,215]
 let input:Float64Array
 function extend(point:{x:number,y:number}){
  if(path.length>=8192)path.splice(-2)
  path.push(point.x,point.y)
 }
 let state=0,aim=318,drag=0,lift=0
 async function init(){
  const response=await fetch(import.meta.env.BASE_URL+'mascot.wasm')
  if(!response.ok)throw new Error('Blood renderer unavailable')
  const {instance}=await WebAssembly.instantiate(await response.arrayBuffer())
  engine=instance.exports as Renderer
  engine.__wasm_call_ctors()
  ptr=engine.blood_alloc(count*4,16)
  if(!ptr)throw new Error('Could not allocate mascot frame')
  if(simulation){
   state=engine.blood_alloc(capacity*8,16)
   if(!state)throw new Error('Could not allocate simulation')
   new Float64Array(engine.memory.buffer,state,capacity).fill(0)
  }
  if(mode===17){
   points=engine.blood_alloc(8192*8,16)
   if(!points)throw new Error('Could not allocate stroke')
   input=new Float64Array(engine.memory.buffer,points,8192)
  }
  frame=new ImageData(new Uint8ClampedArray(engine.memory.buffer as ArrayBuffer,ptr,count*4),canvas.width,canvas.height)
  if(mode===17){
   engine.knife(ptr,count)
   ctx.putImageData(frame,0,0)
   const icon=document.createElement('canvas')
   icon.width=80;icon.height=53
   icon.getContext('2d')!.drawImage(canvas,0,0,320,212,0,0,80,53)
   button.style.cursor='url("'+icon.toDataURL()+'") 2 48, crosshair'
   button.removeAttribute('title')
   ctx.clearRect(0,0,canvas.width,canvas.height)
  }
  wake()
 }
 void init().catch(()=>{
  button.closest('.orbit')!.querySelector('.hint span')!.textContent='Retry?'
  button.setAttribute('aria-label','Retry loading mascot')
  button.addEventListener('click',()=>location.reload(),{once:true})
 })
 function draw(t:number){
  if(!frame)return
  const age=reduce.matches ? .75 : Math.max(0,t-last)/1000
  if(mode===17){
   input.set(path)
   if(engine.carve(ptr,count,state,capacity,t/1000,hits,points,path.length,Number(previewing),Number(reduce.matches)))knockout()
  }
  else if(simulation)engine.simulate(ptr,count,state,capacity,mode,t/1000,hits,aim,drag,lift,Number(reduce.matches))
  else engine.render(ptr,count,mode,t/1000,age,hits,Number(reduce.matches))
  ctx.putImageData(frame,0,0)
 }
 function preview(a?:{x:number,y:number},b?:{x:number,y:number}){
  if(a&&b){
   if(!previewing)path=[a.x,a.y]
   extend(b)
  }
  previewing=!!a&&!!b
  wake()
 }
 function hit(at?:{x:number,y:number},start?:{x:number,y:number}){
  if(mode===17){
   void loadKnockout()
   if(start&&at){
    if(!previewing)path=[start.x,start.y]
    extend(at)
   }else path=[at?.x??318,at?.y??215]
   previewing=false
  }
  if(simulation){
   aim=at?.x??318
   hits++
   wake()
   clearTimeout(timer)
   timer=window.setTimeout(wake,mode===17?8100:7100)
   if(mode===17&&reduce.matches)window.setTimeout(wake,1850)
   return
  }
  if(hits===5)return
  hits++
  last=performance.now()
  clearTimeout(timer)
  timer=window.setTimeout(()=>{hits=0;last=-10000;wake()},hits===5?1500:6000)
  wake()
 }
 function stretch(x:number,y:number){
  drag=x
  lift=Math.max(-130,Math.min(130,y))
  wake()
 }
 return {mode,draw,hit,stretch,preview}
}
