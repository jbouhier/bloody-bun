// Shared foreground steam and sparks, projected through the shot camera.
const air=document.createElement('canvas');air.width=1920;air.height=1080
const ink2=air.getContext('2d')
let nextSeed=4279
const rnd=()=> (nextSeed=16807*nextSeed%2147483647)/2147483647
const flakes=Array.from({length:265},()=>({x:rnd()*11-5.5,y:rnd()*6-3,z:rnd()*7-3.5,size:rnd()**2,phase:rnd()*6.28}))
const plumes=Array.from({length:123},(_,i)=>({born:1.27+i*.0086,rot:rnd()*6,spin:(rnd()-.5)*4,dx:rnd()-.5,dy:rnd()-.5,s:.35+.82*rnd()}))
const smoke=document.createElement('canvas');smoke.width=smoke.height=320
const sc=smoke.getContext('2d'),fuzz=sc.createImageData(320,320)
const lattice=Float32Array.from({length:16384},()=>rnd())
function value(x,y){
 const X=floor(x),Y=floor(y),a=ease(x-X),b=ease(y-Y),k=X+Y*128
 return (lattice[k]*(1-a)+lattice[k+1]*a)*(1-b)+(lattice[k+128]*(1-a)+lattice[k+129]*a)*b
}
for(let i=0;i<320*320;i++){
 let x=i%320/320,y=floor(i/320)/320,f=0
 for(let j=0;j<6;j++)f+=(value(x*3*2**j,y*3*2**j)-.45)*.62**j
 let a=clamp((.54+f)*(1-ease(Math.hypot(x-.5,y-.5)*2)))
 fuzz.data.set([193,219,226,255*a],i*4)
}
sc.putImageData(fuzz,0,0)
ink2.scale(1.5,1.5)
const sparks=Array.from({length:81},(_,i)=>({birth:1.275+.56*rnd()**2,vx:-.54-3.8*rnd(),vy:1.46+4.57*rnd(),vz:1.2*rnd(),rad:.46+1.32*rnd(),life:.21+.68*rnd()}))
let c
function proj(x,y,z){
 let [px,py,pz,qx,qy,qz,qw]=c.cam
 x-=px;y-=py;z-=pz
 const a=2*(qz*y-qy*z),b=2*(qx*z-qz*x),d=2*(qy*x-qx*y)
 let k=-1623.78/(z+qw*d+qy*a-qx*b)
 return [640+(x+qw*a+qz*b-qy*d)*k,360-(y+qw*b+qx*d-qz*a)*k]
}
function glow(x,y,r,col,opacity){
 if(x<-r||x>1280+r||y<-r||y>720+r)return
 let g=ink2.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,col);g.addColorStop(1,'black')
 ink2.globalAlpha=clamp(opacity);ink2.fillStyle=g;ink2.fillRect(x-r,y-r,2*r,2*r)
}
const motes=Array.from({length:172},(_,i)=>({a:rnd(),b:rnd(),u:rnd(),v:rnd(),d:rnd(),phase:rnd()*6.28}))
function puff(x,y,r,rot,gain){
 let g=ink2;g.save();g.globalAlpha=clamp(gain);g.translate(x,y);g.rotate(rot);g.drawImage(smoke,-r/2,-r/2,r,r);g.restore()
}
window.draw=(frame,j,i)=>{
 c=frame
 const t=i/24,u=j/24,ctx=ink2
 ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;ctx.fillStyle="black";ctx.fillRect(0,0,1280,720)
 ctx.globalCompositeOperation="lighter"
 if(t>=3&&t<31.75){
 for(let n=-2;n<=2;n++){
 let [x,y]=proj(n*2.36,1.76,-1.3)
 if(y< -260||y>510)continue
 glow(x,y,142,"#ffab39",.238)
 for(let k=0;k<20;k++)glow(x,y+k*24,60+k*9,"#ffa555",.017*(1-k/20))
 }
 }
 for(let d of flakes){
 let [x,y]=proj(d.x+sin(t*.61+d.phase)*.27,((d.y+t*(.103+.162*d.size)+9)%6)-3,d.z*.71)
 let radius=(.72+1.78*d.size)*(d.z>2.03?3.09:1)
 glow(x,y,radius,d.z>0?"#ffce86":"#94dff8",(.261+.219*sin(t*3+d.phase))*(d.z>2?.37:1)*(t>31?.48:1))
 }
 if(t<3){
 let [h,k]=proj(0,.23+3.42*ease((t-.57)/.8),1.04)
 glow(h,k,196,"#ff320b",.192)
 for(let d of motes){
 let a=t-.79-.91*d.a
 if(a<0||a>1.75)continue
 let s=d.b>.5?1:-1
 let [x,y]=proj(s*(.04+3.24*ease((d.a*.91-.12)/1.19)+a*(1.4+d.u)),(d.v-.5)*4+a*.94,.81+a*.74)
 puff(x,y,(71+287*a)*(.74+d.d),d.phase+a*.34,.19*ease(a/.14)*(1-ease((a-.21)/1.27)))
 }
 }
 for(let at of [9.125,26.17]){
 let q=t-at;if(q<0||q>1.17)continue
 for(let d of motes){
 let a=q-.091*d.a;if(a<0)continue
 let [x,y]=proj((d.u-.5)*(.8+a*10),-1.23+a*(d.v*2.85+.38),1.29+d.b*.53)
 puff(x,y,(46+211*a)*(.77+d.d),d.phase+a*.86,.099*ease(a/.04)*(1-ease(a/1.17)))
 }
 }
 if(t>16.25&&t<19.375||t>23.5&&t<26.54){
 for(let d of motes){
 let saw=t<20,start=saw?16.97:23.56
 let a=t-start-d.a*(saw?1.72:2.49)
 if(a<0||a>.61)continue
 let base=saw?5.23-d.a*10.4:(d.u-.5)*3
 function spark(q){return proj(base+(d.b-.5)*9*q,(saw?.32:-.47)+q*(d.v*5.4+.52)-8.05*q*q,1.41+q*d.u)}
 let [x,y]=spark(a),[p,b]=spark(a-.014)
 glow(x,y,13*d.d,"#ff6a16",.44*(1-a/.61))
 ctx.globalAlpha=1-a/.61;ctx.lineWidth=.73+d.d*1.38;ctx.strokeStyle="#ffcd6e";ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(p,b);ctx.stroke()
 }
 }
 if(t>37.11){
 let [x,y]=proj(-.266,-.16,.843)
 glow(x,y,173,"#ff6721",.052*c.lamp);glow(x,y,59,"#ffd184",.121*c.lamp)
 }
 return air.toDataURL()
}
