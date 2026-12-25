// Short synthesized effects. No audio context until a user opts in.
let ctx: AudioContext | undefined
let master: GainNode
let buffer: AudioBuffer
let enabled=false
export function tone(from:number,to:number,seconds:number,level=.09,type:OscillatorType='sine',delay=0,pan=0){
 if(!enabled||!ctx)return
 const start=ctx.currentTime+delay,osc=ctx.createOscillator(),gain=ctx.createGain(),pos=ctx.createStereoPanner()
 pos.pan.value=pan
 osc.type=type
 osc.frequency.setValueAtTime(from,start)
 osc.frequency.exponentialRampToValueAtTime(to,start+seconds)
 gain.gain.setValueAtTime(0,start)
 gain.gain.linearRampToValueAtTime(level,start+.006)
 gain.gain.exponentialRampToValueAtTime(.0001,start+seconds)
 osc.connect(gain).connect(pos).connect(master)
 osc.start(start);osc.stop(start+seconds)
}
export function rush(duration:number,level=.12){
 if(!enabled||!ctx)return
 const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),t=ctx.currentTime
 src.buffer=buffer;src.loop=true
 filter.type='bandpass';filter.Q.value=1.6
 filter.frequency.setValueAtTime(220,t);filter.frequency.exponentialRampToValueAtTime(3900,t+duration*.6)
 filter.frequency.exponentialRampToValueAtTime(350,t+duration)
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+duration*.45)
 gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
 src.connect(filter).connect(gain).connect(master);src.start();src.stop(t+duration)
}
export function impact(strength=1){
 tone(210+strength*110,47,.22,.19*strength)
 tone(780,350,.07,.05*strength,'triangle')
}
export function soundControls(){
 const toggles=document.querySelectorAll<HTMLButtonElement>('[data-sound],#sound')
 for(const b of toggles)b.onclick=()=>{
   if(!ctx){
     ctx=new AudioContext()
     master=ctx.createGain();master.connect(ctx.destination)
     buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
     const data=buffer.getChannelData(0)
     for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   }
   enabled=!enabled
   if(enabled)void ctx.resume()
   master.gain.setTargetAtTime(enabled?.7:0,ctx.currentTime,.008)
   for(const button of toggles){
     button.setAttribute('aria-pressed',String(enabled))
     button.querySelector('span')!.textContent=enabled?'on':'off'
     button.querySelector('#waves')?.setAttribute('d',enabled?'M14 7q3 3 0 6M17 4q5 6 0 12':'m14 8 4 4m0-4-4 4')
   }
   tone(380,920,.18)
 }
 document.addEventListener('click',e=>{
   if(!(e.target instanceof Element))return
   const b=e.target.closest('button,summary')
   if(b&&!b.matches('#mascot,#sound,[data-sound],[data-fx]'))tone(b.hasAttribute('data-copy')?1320:760,370,.065,.07,'triangle')
 })
}
