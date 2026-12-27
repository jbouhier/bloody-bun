import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const mod=new WebAssembly.Module(readFileSync(new URL('../public/mascot.wasm',import.meta.url)))
assert.deepEqual(WebAssembly.Module.imports(mod),[])
for(const mode of [9,10,11,12,13,14,15,16]){
 const e=new WebAssembly.Instance(mod).exports
 e.__wasm_call_ctors()
 const count=636*660,size=28000+(mode>=13?636*470:0)
 const ptr=e.blood_alloc(count*4,16),state=e.blood_alloc(size*8,16)
 const s=new Float64Array(e.memory.buffer,state,size)
 const pixels=new Uint32Array(e.memory.buffer,ptr,count)
 s.fill(0)
 function frame(t,serial,aim=318,stretch=0){
  e.simulate(ptr,count,state,size,mode,t,serial,aim,318,stretch,0)
  return pixels
 }
 frame(0,0)
 const body=()=>pixels.subarray(190*636).reduce((n,c)=>n+Number(c!==0),0)
 const initial=body()
 assert.ok(initial>160000)
 assert.ok(pixels.subarray(0,190*636).some(Boolean),'blade visible')
 if(mode===9){
  // Chop twice, drag, then release. Check both the peak and the residual
  // displacement: runaway springs can stay finite while destroying the frame.
  for(const fps of [20,40,50,60,90,120]){
   s.fill(0)
   for(let i=0;i<fps*4;i++){
    const t=i/fps
    frame(t,t<.2?0:t<1?1:2,318,t>1.2&&t<1.7?120:0)
    for(let b=100;b<1372;b+=2){
     assert.ok(Math.abs(s[b])<(t>3 ? .1 : 170),'unstable spring at '+fps+' fps, t='+t)
    }
   }
  }
  s.fill(0)
  for(let i=1;i<=15;i++)frame(i/60,0,318,80)
  assert.ok(s[100+318*2]>50,'drag stretches springs')
 }
 for(let i=0;i<80;i++){
  frame(1+i/60,1,240)
  if(mode===12&&i===30)assert.ok(Math.abs(s[1400+4*(30*90+34)]-241)>10,"particles displaced by blade")
 }
 assert.equal(s[4],240)
 assert.ok(s[5]>140,'blade reaches body')
 if(mode===10)assert.ok(body()<initial*.95,'volume drops')
 if(mode===11)assert.ok(s[34]*s[38]<0,'pieces rotate apart')
 for(let serial=2;serial<=5;serial++){
  for(let i=0;i<32;i++)frame(2+serial+i/60,serial)
  assert.ok(s.every(Number.isFinite))
  assert.ok(body()>25000)
 }
 frame(12,5)
 assert.equal(s[1],0)
 assert.ok(Math.abs(body()-initial)<2000)
 console.log(mode,'physics passed')
}
