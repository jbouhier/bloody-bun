// Mechanical detail in local coordinates
for(let g of wheels)for(let j=0;j<22;j++){
 let a=PI*j/11
 disk(g,carbon,.735*sin(a),.735*cos(a),.087,.051,.025)
 rivet(g,.735*sin(a),.735*cos(a),.11,.036,brass)
}
for(let s of [-1,1]){
 for(let i=0;i<3;i++)line(foundry,i===1?rust:carbon,[[4.6*s,3,-.88],[3.45*s,1.93+i*.22,-.88],[2.6*s,1.49+i*.18,-.83],[1.9*s,1.87+i*.13,-.92],[1.2*s,3,-.91]],.078-.019*i)
 for(let i=0;i<9;i++)rivet(gates[s===1?1:0],-s*1.5,i*.44-1.8,.459,.063,brass)
}
scene.traverse(o=>{
 if(o.children.length===7&&o.children[2]?.material===red&&o.children[5]?.isMesh){o.children[2].geometry=new T.SphereGeometry(1,30,18,0,PI*2,0,PI/2);o.children[2].scale.set(.156,.776,.763)}
 if(o.children.length===7&&o.children[5].material===bulb){
 for(let s of [-1,1])for(let i=0;i<4;i++){
 let a=(i+.8)*.33
 rivet(o,s*.977*sin(a),.034,.058+.815*cos(a),.03,brass)
 }
 }
})
window.capture=(start,end)=>{
 const sample=i=>{let t=i/24;if(i>=891)t=37.125+(i-891)/13.7
 animate(t);scene.updateMatrixWorld(true);C.updateMatrixWorld(true)
 return {cam:[...C.position.toArray(),...C.quaternion.toArray()],focus:post.uniforms.focus.value,pulse:[...pulse.position.toArray(),pulse.intensity],lamp:memorial.children[5].material.color.r}}
 const active=new Set, changed=new Set, init=new Map, frames=[]
 for(let i=start;i<end;i++){
 frames.push(sample(i))
 scene.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)for(let u=o;u;u=u.parent)active.add(u)})
 if(i===start)scene.traverse(o=>init.set(o,[o.matrix.clone(),o.visible]))
 else scene.traverse(o=>{let [m,v]=init.get(o);if(v!==o.visible||!m.equals(o.matrix))changed.add(o)})
 }
 sample(start)
 let groups=[],parts=[],map=new Map,parents=new Map,materials=[navy,rust,steel,brass,orange,haze,teal,red,chrome,metal,carbon,gold,dark,skin,ink,white,pink,cyan,ivory,dot,bulb,glove]
 function walk(o,g,rel){
 if(!active.has(o))return
 let matx=rel.clone().multiply(o.matrix)
 if(changed.has(o)){
 let id=groups.length
 groups.push({parent:g,keys:[]});map.set(o,id);parents.set(o,rel);g=id;matx.identity()
 }
 if(o.isMesh&&!o.material.transparent){
 let m=materials.indexOf(o.material);if(m<0)m=materials.push(o.material)-1
 let d=parts.find(x=>x.m===m&&x.g===g)
 if(!d){d={m,g,p:[],f:[]};parts.push(d)}
 let a=o.geometry.clone().applyMatrix4(matx),offset=d.p.length/3
 for(let k of a.attributes.position.array)d.p.push(k)
 let idx=a.index?.array||Array.from({length:a.attributes.position.count},(_,i)=>i)
 for(let j=0;j<idx.length;j++)d.f.push(idx[j]+offset)
 }
 for(let child of o.children)walk(child,g,matx)
 }
 walk(scene,-1,new T.Matrix4())
 for(let i=start;i<end;i++){
 sample(i)
 for(let [o,g] of map){
 let p=v(),q=new T.Quaternion(),s=v(),m=parents.get(o).clone().multiply(o.matrix)
 m.decompose(p,q,s)
 let keys=groups[g].keys,prev=keys.at(-1)
 if(!Number.isFinite(q.w)){q.identity();s.setScalar(.00001)}
 if(!o.visible)s.setScalar(.000001)
 if(prev&&q.x*prev[3]+q.y*prev[4]+q.z*prev[5]+q.w*prev[6]<0)q.set(-q.x,-q.y,-q.z,-q.w)
 keys.push([...p.toArray(),...q.toArray(),...s.toArray()])
 }
 }
 function encode(a){let buf=new Uint8Array(a.buffer),str='';for(let k=0;k<buf.length;k+=16384)str+=String.fromCharCode(...buf.subarray(k,k+16384));return btoa(str)}
 window.buffers=parts.map(d=>[encode(new Float32Array(d.p)),encode(new Int32Array(d.f))])
 return {start,end,frames,groups,parts:parts.map(({m,g})=>({m,g})),materials:materials.map(m=>({rgb:m.color.toArray(),metal:m.metalness||0,rough:m.roughness||.35,emit:m.isMeshBasicMaterial===true}))}
}
