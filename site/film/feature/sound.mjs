import fs from 'node:fs'
const read=k=>{let b=fs.readFileSync(k+'.wav');return new Int16Array(b.buffer,b.byteOffset+44,(b.length-44)/2)}
const voice=read("voice"),music=read("music"),effects=read("effects"),foley=read("foley")
const {max,min,cos,PI,tanh}=Math
const hz=48000,N=hz*40,ramp=(x)=>.5-.5*cos(PI*max(0,min(1,x)))
function save(k,buf){
 let b=Buffer.from(fs.readFileSync('effects.wav'))
 for(let i=0;i<2*N;i++)b.writeInt16LE(Math.round(max(-1,min(1,buf[i]))*32767),44+2*i)
 fs.writeFileSync(k+'.wav',b)
}
let lines=[[.35,1.32,2.25],[7.14,14.77,1.57],[28.14,43.31,3.55],[32.91,47.98,3.02]]
let score=[[0,0,5.1,1.08,.25,.73],[4.38,12.07,4.76,.92,.68,.15],[9.65,21.41,12.89,.77,.5,.12],[23.48,35.3,2.8,.56,.28,.17],[28.22,46.61,8.94,.65,.46,.42]]
let stems=Array.from({length:5},()=>new Float32Array(N*2))
for(let i=0;i<N;i++){
 let t=i/hz
 let duck=0
 for(let [at,src,d] of lines)duck=max(duck,ramp((t-at+.18)/.28)*ramp((at+d+.27-t)/.39))
 for(let k=0;k<2;k++){
 let p=i*2+k
 function edit(buf,clips){
 let sum=0
 for(let [at,src,d,g=1,a=.04,b=.06] of clips){
 let q=t-at;if(q>=0&&q<d)sum+=g*ramp(q/a)*ramp((d-q)/b)*buf[2*Math.round((q+src)*hz)+k]/32768
 }
 return sum
 }
 let line=edit(voice,lines),musicOnly=edit(music,score)
 let bed=edit(foley,[[.05,1,2.6,.78,.28,.4],[3.15,1.3,5.67,1.2,.34,.29],[16.61,10.44,2.19,.42,.12,.46],[23.56,10.88,2.64,.57,.25,.18]])
 let fx=effects[p]/32768
 if(t>=37.125){
 let j=37.125+(t-37.125)*1.75
 fx=j>=40?0:(effects[Math.floor(j*hz)*2+k]||0)/32768
 }
 if(t>=38.46)fx+=edit(foley,[[38.46,1.01,.49,.56,.007,.27]])
 let sound=fx*(t>26.7?1.21:.83)+bed
 stems[0][p]=line;stems[1][p]=musicOnly;stems[2][p]=sound*.7
 stems[3][p]=.93*tanh(3.95*line+(sound+musicOnly)*(1-.64*duck))
 stems[4][p]=.93*tanh(sound*1.15+musicOnly*1.22)
 }
}
;['narration','score','design','training','wordless'].forEach((n,i)=>save(n,stems[i]))
