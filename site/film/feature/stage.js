const scene=C.scene,dir='s'+index+'/',shot=JSON.parse(fs.read(dir+'shot.json'))
for(let o of [...scene.objects])D.objects.remove(o,{do_unlink:true})
function obj(name,data=null){
 let o=D.objects.new(name,data);scene.collection.objects.link(o);o.rotation_mode="QUATERNION";return o
}
const mats=shot.materials.map((m,i)=>{
 let a=D.materials.get("Finish"+i)
 if(a&&![4,5,12,15,17].includes(i))return a
 a=D.materials.new("Casting"+i);a.use_nodes=true
 const b=a.node_tree.nodes.get("Principled BSDF")
 function set(k,v){b.inputs.get(k).default_value=v}
 set("Base Color",[...m.rgb.map(x=>Math.min(1,x)),1]);set("Roughness",m.rough);set("Metallic",m.metal)
 if(index===12&&m.emit&&i>=22){set("Base Color",[.08,.04,.01,1]);set("Emission Color",[1,.44,.088,1])}else if(m.emit){set("Emission Color",[...m.rgb,1]);set("Emission Strength",2)}
 if(m.rgb[0]>.25&&m.rgb[1]<.01&&!m.emit)set("Coat Weight",.36)
 return a
})
const rigs=shot.groups.map((_,i)=>obj("Mount"+i))
function key(o,k,v,f){o[k]=v;o.keyframe_insert(k,{frame:f})}
function track(o,k,arr){
 let prev=""
 for(let i=0;i<arr.length;i++){
 let a=arr[i],sig=JSON.stringify(a)
 if(i!==0&&sig===prev&&(i===arr.length-1||JSON.stringify(arr[i+1])===sig))continue
 key(o,k,a,i+1);prev=sig
 }
}
for(let i=0;i<rigs.length;i++){
 let o=rigs[i],g=shot.groups[i]
 if(g.parent>=0)o.parent=rigs[g.parent]
 track(o,"location",g.keys.map(a=>a.slice(0,3)))
 track(o,"rotation_quaternion",g.keys.map(a=>[a[6],a[3],a[4],a[5]]))
 track(o,"scale",g.keys.map(a=>a.slice(7)))
}
function read(path,type){let b=fs.read_bytes(dir+path);return new type(b.buffer,b.byteOffset,b.byteLength/4)}
for(let i=0;i<shot.parts.length;i++){
 let d=shot.parts[i],name="Casting"+i,o=obj(name,D.meshes.new(name))
 let positions=read(i+"p",Float32Array),face_vertices=read(i+"f",Int32Array)
 await bulk.mesh_upload({object:name,positions,face_vertices,face_sizes:new Int32Array(face_vertices.length/3).fill(3),smooth:true})
 if(d.g>=0)o.parent=rigs[d.g]
 o.data.materials.append(mats[d.m])
}
let cam=obj("Optics",D.cameras.new("Optics"));scene.camera=cam;cam.data.lens=45.105
cam.data.dof.use_dof=true;cam.data.dof.aperture_fstop=[.204,.185,.26,.18,.19,.16,.21,.28,.153,.18,.22,.25,.177][index]
let shots=shot.frames
track(cam,"location",shots.map(a=>a.cam.slice(0,3)))
track(cam,"rotation_quaternion",shots.map(({cam:a})=>[a[6],a[3],a[4],a[5]]))
track(cam.data.dof,"focus_distance",shots.map(a=>a.focus))
function light(name,p,c,power,size){
 let l=obj(name,D.lights.new(name,"POINT"));l.location=p;l.data.color=c;l.data.energy=power;l.data.shadow_soft_size=size;return l
}
const board=index===11,end=index===12
let keyLight=light("Silk",[-3,4,3.15],[1,.706,.49],end?343:board?1180:940,1.36)
light("Edge",[2.3,2.65,-2.05],[.045,.75,1],board?830:1580,.63)
light("Fire",[-2.6,1.32,-2.12],[1,.19,.027],board?1420:1040,.37)
light("Bounce",[1,.65,3.85],[1,.79,.69],end?89:board?367:264,1.75)
if(index===0)light("Gate",[0,2,-3.6],[1,.42,.06],1460,.4)
if(!board&&!end&&index!==0)light("Pendant",[0,1.32,-1.17],[1,.45,.095],79,.27)
const pulse=light("Alarm",[0,1,1],[1,.032,.003],0,.42)
track(pulse,"location",shots.map(a=>a.pulse.slice(0,3)))
track(pulse.data,"energy",shots.map(a=>a.pulse[3]*48))
if(end){
 let socket=mats[shot.parts.find(d=>d.m>=22&&shot.materials[d.m].emit).m].node_tree.nodes.get("Principled BSDF").inputs.get("Emission Strength")
 track(socket,"default_value",shots.map(a=>a.lamp*.68))
 let l=light("Beam",[-.28,-.19,1.07],[1,.54,.13],16,.23)
 track(l.data,"energy",shots.map(a=>a.lamp*5))
}
scene.frame_start=1;scene.frame_end=shots.length;scene.frame_set(1)
scene.render.motion_blur_shutter=.26
scene.render.use_motion_blur=![1,2,4,5,8,11].includes(index)
scene.view_settings.exposure=index===0?.3:index===11?.18:.1
return {count:scene.objects.length,frames:shots.length}
