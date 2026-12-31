import fs from 'node:fs'
const dir=process.env.FOUNDRY||'../foundry/'
const src=process.env.STEMS||'./'
function read(name){
 let b=fs.readFileSync(name+'.wav')
 if(b.readInt32LE(24)!==48000||b.readInt16LE(22)!==2||b.readInt16LE(34)!==16)throw Error(name)
 return new Int16Array(b.buffer,b.byteOffset+44,(b.length-44)/2)
}
const M=read(dir+'mechanisms'),F=read(src+'foley'),D=read(dir+'drips'),W=read(dir+'splatter')
const score=read(src+'score'),vox=read(src+'narration'),fx=new Float32Array(score.length)
const rate=48000,{min,max,PI,exp,sqrt,cos}=Math,ramp=x=>.5-.5*cos(PI*min(1,max(x,0)))
const cues=[]
function cue(label,time,s,offset,duration,speed,db,pan=0,low=9000,fade=.012,tail=.096){
 let n=Math.round(duration*rate),buf=new Float32Array(n*2),peak=.00001
 for(let c=0;c<2;c++){
 let a=0,b=0,h=0,lo=1-exp(-2*PI*low/rate),hi=1-exp(-2*PI*38/rate)
 for(let j=0;j<n;j++){
 let t=j/rate,pos=offset*rate+j*speed,u=Math.floor(pos),f=pos-u
 let y=((s[2*u+c]||0)*(1-f)+(s[2*u+c+2]||0)*f)/32768
 a+=lo*(y-a);b+=lo*(a-b);h+=hi*(b-h)
 let v=(b-h)*ramp(t/fade)*ramp((duration-t)/tail)*sqrt(1+(c?pan:-pan))
 buf[j*2+c]=v;peak=max(peak,Math.abs(v))
 }}
 let gain=10**(db/20)/peak
 for(let i=0;i<buf.length;i++)fx[2*Math.round(time*rate)+i]+=gain*buf[i]
 cues.push({label,frame:Math.round(time*24),time,source:s===M?'mechanisms':s===F?'foley':s===D?'drips':'splatter',offset,duration,speed,db,pan,low})
}
// Gates, footsteps and paper
cue('seal unlock',.305,M,17.02,.38,.66,-17,-.1,5600)
cue('gate carriage',.84,M,1.81,1.57,.84,-17,0,3150,.07,.29)
cue('gate stop',2.016,M,9.345,.55,1.07,-13,.14,3400)
for(const [i,t] of [2.39,2.76,3.184,3.575,3.967,4.38].entries())cue('boot',t,M,i%2?15.702:17.051,.205,i%2?.67:.51,-24+i*.33,.07*i-.19,2600,.007,.065)
cue('belt',3.68,M,12.415,1.6,.52,-24,.24,2800,.21,.32)
cue('files',5.59,M,14.86,.81,1.18,-19,.26,6300)
cue('stack',6.82,M,15.48,.51,.83,-17,-.23)
cue('press catch',8.69,M,17.04,.27,1.21,-19,.14)
cue('press',8.965,M,13.76,1.31,.891,-4,0,6400,.01,.26)
cue('squeeze',9.15,W,.26,.35,1.14,-17,.18,4600)
cue('helmet',10.057,F,1.444,.73,1.24,-16,.49,5900,.008,.23)
cue('bundle flips',10.24,M,15.31,.45,1.57,-19,-.16)
cue('ratchet',11.847,M,12.44,.44,1.58,-17,.06,7400,.013,.085)
cue('needle stop',12.278,M,17.071,.24,1.65,-18,.07,8100,.007)
for(let [i,t] of [13.74,14.708,15.676].entries()){
 cue('carton',t-.092,M,[9.35,10.312,11.226][i],.49,[1.13,.98,1.04][i],-11,0,4850)
 cue('latch',t+.095,M,17.051,.29,1.24-i*.08,-21,.08,4800)
}
// Blade travels across the screen. Leave space before the switch.
cue('teeth right',17.04,F,10.62,1.12,.8,-22,.59,2400,.35,.36)
cue('teeth left',17.78,F,13.56,1.37,.88,-20,-.46,2100,.32,.23)
cue('blade exit',18.459,F,1.477,.67,1.77,-21,-.55,5200,.014,.31)
for(let i=0;i<3;i++)cue('relay',19.55+.41*i,M,17.066,.182,1.68-i*.105,-22,.26*i-.44,4700,.003,.065)
cue('reject',20.773,M,15.385,.58,.711,-14,.3,3900)
cue('stop switch',22.474,M,15.421,.67,1.05,-10,.02,5800)
cue('release',23.036,M,17.06,.32,.87,-19,.12,4800)
cue('gear train',23.59,M,12.279,2.63,.42,-16,-.13,2500,.12,.26)
cue('roller',24.185,M,10.304,.71,.78,-15,.31,2500)
cue('crunch',25.046,W,1.744,.44,.88,-19,-.26,1900)
cue('brake',25.985,M,13.75,1.05,.81,-9,.16,1750,.032,.36)
cue('counter',27.059,M,12.45,.76,1.09,-19,0,5700,.044,.17)
cue('paper',28.277,M,18.04,.58,1.35,-19,-.17,6800,.05,.16)
cue('wax seal',29.331,M,9.364,.49,1.18,-8,.13,3200)
cue('hand-off',30.405,M,14.89,.57,.927,-24,-.26,5300)
cue('cup',31.705,F,1.437,.58,1.74,-20,-.32,7800)
cue('pour',31.798,F,15.703,1.74,1.12,-13,-.31,7800,.04,.38)
cue('straw',35.87,D,.633,.53,.98,-11,.16,3500,.045,.17)
cue('last drop',37.455,D,.007,.35,.85,-15,0,6600)
cue('loose part',37.765,M,15.695,.31,1.14,-19,.2,5200)
cue('lamp out',38.225,M,17.07,.26,1.36,-16,-.06,6500,.004,.108)
fs.writeFileSync("cues.json",JSON.stringify(cues,null,2))
function write(k,a){
 let b=Buffer.from(fs.readFileSync(src+'score.wav'))
 for(let i=0;i<a.length;i++)b.writeInt16LE(Math.round(max(-1,min(1,a[i]))*32767),44+i*2)
 fs.writeFileSync(k+'.wav',b)
}
write('foley-edit',fx)
for(let narration of [true,false]){
 let a=new Float32Array(fx.length)
 for(let i=0;i<a.length;i++){
 let t=i/(rate*2),duck=0
 if(narration)for(let [l,r] of [[.46,2.42],[7.3,8.55],[28.28,31.53],[33.05,35.74]])duck=max(duck,ramp((t-l+.21)/.23)*ramp((r+.32-t)/.38))
 let space=1-.56*ramp((t-35.48)/.46)*ramp((36.65-t)/.35)-.26*ramp((t-29.14)/.22)*ramp((29.93-t)/.33);let v=(narration?vox[i]/32768*2.84:0)+score[i]/32768*(narration?2.12:2.61)*space*(1-.65*duck)+fx[i]*(narration?1.12:1.47)*(1-.48*duck)
 let x=Math.abs(v);a[i]=x<.63?v:Math.sign(v)*(.63+.178*Math.tanh((x-.63)/.178))
 }
 write(narration?'training':'wordless',a)
}
