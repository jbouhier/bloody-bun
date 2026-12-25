// blood run --release mascot.blood | node export.cjs
const fs=require('fs'),sharp=require('../../../../site/node_modules/sharp')
const raw=fs.readFileSync(0),X=241,Y=257,Z=171,L=X*Y,N=L*Z
if(raw.length!==N*5)throw Error('Incomplete Blood field')
const d=new Float32Array(N),m=new Uint8Array(N),id=new Int32Array(N)
for(let i=0;i<N;i++){d[i]=raw.readFloatLE(5*i)*84;m[i]=raw[5*i+4]}
const step=[1,X,L]
// Resolve ambiguous checkerboard faces before joining neighboring cells.
for(let pass=0;pass<6;pass++){
 let changes=0
 for(let i=L;i<N-L-X-1;i++){
 if(Math.abs(d[i])>2.5)continue
 for(let j=0;j<3;j++){
 const a=i+step[j],b=i+step[(j+1)%3],c=a+b-i
 if((d[i]<0)===(d[c]<0)&&(d[a]<0)===(d[b]<0)&&(d[i]<0)!==(d[a]<0)){
 const k=[i,a,b,c].reduce((p,q)=>Math.abs(d[p])<Math.abs(d[q])?p:q)
 d[k]=d[k]<0?.08:-.08
 changes++
 }
 }
 }
 console.error('Ambiguous faces:',changes)
 if(!changes)break
}
const P=[],V=[],F=[[],[],[],[]],corners=[0,1,X,X+1,L,L+1,L+X,L+X+1]
for(let z=1;z<Z-1;z++)for(let y=1;y<Y-1;y++)for(let x=1;x<X-1;x++){
 const i=x+y*X+z*L
 if(Math.abs(d[i])>2.5)continue
 let a=0,b=0,c=0,n=0
 for(let k=0;k<8;k++)for(let j=0;j<3;j++){
 if(k&(1<<j))continue
 let l=i+corners[k],r=l+step[j]
 if((d[l]<0)===(d[r]<0))continue
 let t=d[l]/(d[l]-d[r])
 a+=(k&1)+(j===0?t:0);b+=((k>>1)&1)+(j===1?t:0);c+=(k>>2)+(j===2?t:0);n++
 }
 if(!n)continue
 const h=id[i]=P.length/3
 P.push((x+a/n-120)/84,(y+b/n-149)/84,(z+c/n-85)/84)
 let normal=step.map(s=>corners.reduce((sum,k)=>sum+d[i+k+s]-d[i+k-s],0)),len=Math.hypot(...normal)||1
 V.push(...normal.map(v=>v/len))
 for(let j=0;j<3;j++){
 let r=i+step[j]
 if((d[i]<0)===(d[r]<0))continue
 let u=step[(j+1)%3],v=step[(j+2)%3]
 if(d[i]>=0)[u,v]=[v,u]
 F[m[d[i]>=0?i:r]].push(h,id[i-u],id[i-u-v],h,id[i-u-v],id[i-v])
 }
}
let blocks=[],size=0
let doc={asset:{version:'2.0',generator:'Blood / surface nets'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'Bloody Bun 05'}],bufferViews:[],accessors:[],materials:[[.86,.004,.019],[.012,.004,.007],[1,.79,.55],[.65,.001,.009]].map((color,i)=>({name:['Scarlet','Ink','Bandage','Blood'][i],pbrMetallicRoughness:{baseColorFactor:[...color,1],roughnessFactor:[.49,.55,.8,.17][i],metallicFactor:0}}))}
function add(data,index=false){
 let b=Buffer.from(data.buffer),k=blocks.length
 blocks.push(b);doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length});size+=b.length
 doc.accessors.push({bufferView:k,componentType:index?5125:5126,count:data.length/(index?1:3),type:index?'SCALAR':'VEC3'})
 return k
}
add(new Float32Array(P));add(new Float32Array(V))
for(let op of ['min','max'])doc.accessors[0][op]=[0,1,2].map(j=>new Float32Array(blocks[0].buffer).reduce((a,v,k)=>k%3===j?Math[op](a,v):a,op==='min'?Infinity:-Infinity))
doc.meshes=[{primitives:F.map((f,j)=>({attributes:{POSITION:0,NORMAL:1},material:j,indices:add(new Uint32Array(f),true)}))}]
doc.buffers=[{byteLength:size}]
let json=JSON.stringify(doc);while(json.length%4)json+=' '
const words=(...a)=>Buffer.from(new Uint32Array(a).buffer)
fs.writeFileSync('05.glb',Buffer.concat([words(0x46546c67,2,28+json.length+size,json.length,0x4e4f534a),Buffer.from(json),words(size,0x004e4942),...blocks]))
// Orthographic studio portrait
const W=1800,H=2200,pix=Buffer.alloc(W*H*3),C=Math.cos(.58),S=Math.sin(.58)
function dist(x,y,z){
 let i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
 if(i<0||j<0||k<0||i>=X-1||j>=Y-1||k>=Z-1)return 32
 x-=i;y-=j;z-=k;i+=j*X+k*L
 return ((d[i]*(1-x)+d[i+1]*x)*(1-y)+(d[i+X]*(1-x)+d[i+X+1]*x)*y)*(1-z)+((d[i+L]*(1-x)+d[i+L+1]*x)*(1-y)+(d[i+L+X]*(1-x)+d[i+L+X+1]*x)*y)*z
}
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 let u=(i-W/2)/7.2,y=149-19+(H/2-j)/7.2,t=123,x,z
 while(t> -120){x=120+C*u+S*t;z=85-S*u+C*t;let r=Math.min(4,dist(x,y,z));if(r<.04)break;t-=Math.max(.035,.78*r)}
 let shadow=Math.exp(-((u/63)**2)-((y-4)/6)**2),rgb=[250,246,242].map(v=>v-48*shadow-7*(j/H))
 if(t> -120){
 let mat=m[Math.round(x)+Math.round(y)*X+Math.round(z)*L]
 if(z>120){let U=Math.abs(x-120)/84,T=(y-149)/84;if(mat===1)mat=0;if(Math.hypot(U-.499,T-.384)<.068||Math.hypot(Math.max(0,U-.116),T-.305)<.037)mat=1}
 let a=dist(x+1,y,z)-dist(x-1,y,z),b=dist(x,y+1,z)-dist(x,y-1,z),c=dist(x,y,z+1)-dist(x,y,z-1)
 let l=Math.hypot(a,b,c)||1;a/=l;b/=l;c/=l
 let nx=a*C-c*S,nz=a*S+c*C,light=Math.max(0,-.55*nx+.72*b+.42*nz)
 let occ=1
 for(let q of [3,9,22]){let A=x+a*q,B=y+b*q,D=z+c*q;occ-=.19*Math.max(0,1-dist(A,B,D)/q)*Math.min(1,Math.max(0,Math.min(A,B,D,X-1-A,Y-1-B,Z-1-D)/6))}
 let glint=Math.max(0,-.326*nx+.427*b+.843*nz)**(mat===3?130:28)
 let rim=Math.max(0,.86*nx+.43*b-.26*nz)**5
 let base=[[255,13,38],[28,14,19],[255,222,177],[222,0,19]][mat]
 let noise=(Math.random()-.5)*(mat===2?15:5)
 rgb=base.map((v,k)=>Math.min(255,Math.max(0,occ*(v*(.54+.53*light+.12*b)+[23,2,10][k]*Math.max(0,-b)+glint*[42,19,9,200][mat]+rim*[108,63,50][k]+noise))))
 }
 pix.set(rgb,(j*W+i)*3)
}
sharp(pix,{raw:{width:W,height:H,channels:3}}).resize(1350).png().toFile('05.png')
