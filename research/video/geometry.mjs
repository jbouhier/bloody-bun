// Extract the same geometry as capture.js without a browser. Canvas textures are
// irrelevant here. The transfer uses mesh positions, indices and material IDs.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url))
const out = root+'build/video-lab/'
const studio = root+'site/film/foundry/'
const feature = root+'site/film/feature/'
let src = fs.readFileSync(studio+'studio.mjs','utf8')
  .replace('./three.module.js', studio+'node_modules/three/build/three.module.js')
  .replace('./RoundedBoxGeometry.js', studio+'node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js')
  .replace(/const W = [\s\S]*?scene = new T.Scene/, 'const W=480,H=270,scene = new T.Scene')
  .replace(/R.setSize[\s\S]*?append\(R.domElement\)/, `
const window={}, ctxMock={fillRect(){},beginPath(){},arc(){},fill(){},
createRadialGradient(){return {addColorStop(){}}}},document={createElement(){return {getContext(){return ctxMock}}}}`)
src+='\n'+fs.readFileSync(studio+'Factory.mjs','utf8')+'\n'+fs.readFileSync(feature+'capture.js','utf8')
src+='\nexport { window as api }'
const oldAngle = '(-41 * PI) / 180 + (i * PI) / 2'
if(!src.includes(oldAngle))throw Error('Check decal code version')
for(const name of ['base','fixed']){
  const dir=out+name+'/'
  fs.mkdirSync(dir+'s2',{recursive:true})
  const code=name==='base'?src:src.replace(oldAngle,'(-41 * PI) / 180 + ((1-i) * PI) / 2')
  fs.writeFileSync(dir+'scene.mjs',code)
  const {api}=await import(dir+'scene.mjs')
  // Repeat previous captures so that any lingering animation state is identical.
  api.capture(0,72)
  api.capture(72,162)
  const shot=api.capture(162,285)
  fs.writeFileSync(dir+'s2/shot.json',JSON.stringify(shot))
  let changed=[]
  api.buffers.forEach(([p,f],i)=>{
    for(const [tag,data] of [['p',p],['f',f]]){
      const b=Buffer.from(data,'base64'),file='s2/'+i+tag
      fs.writeFileSync(dir+file,b)
      const ref=name==='base'?root+'build/lab/full/':out+'base/'
      if(!fs.readFileSync(ref+file).equals(b))changed.push([i,tag,shot.parts[i]])
    }
  })
  console.log(name,shot.groups.length,shot.parts.length,changed.length,changed.slice(0,8))
  if(name==='fixed' && !fs.readFileSync(dir+'s2/shot.json').equals(fs.readFileSync(out+'base/s2/shot.json')))throw Error('tracks changed')
}
// Test the entrance walk only after the gates are open. For each foot
// transform every vertex of its boot mesh. The floor is a box with top Y=-1.87.
const contactTest = `
export function gaps(){
  const out=[]
  const soles=hero.legs.map(leg=>leg.children[1])
  const floor=yard.children.find(o=>o.isMesh && o.position.y===-2.07 && o.scale.x===20)
  const ground=new T.Box3().setFromObject(floor,true).max.y
  for(let i=51;i<72;i++){
    animate(i/24)
    scene.updateMatrixWorld(true);C.updateMatrixWorld(true)
    function lowest(){
      let pt=v(0,Infinity,0)
      for(let shoe of soles){
        let xyz=shoe.geometry.attributes.position
        for(let j=0;j<xyz.count;j++){
          const p=v().fromBufferAttribute(xyz,j).applyMatrix4(shoe.matrixWorld)
          if(p.y<pt.y)pt=p
        }
      }
      const delta=pt.y-ground
      const pixels=540*(pt.clone().project(C).y-pt.clone().setY(ground).project(C).y)
      const q=pt.clone().project(C)
      return {delta,pixels,soleY:(1-q.y)*540,floorY:(1-q.y)*540+pixels}
    }
    const before=lowest()
    hero.base.position.y-=before.delta
    scene.updateMatrixWorld(true)
    const after=lowest()
    hero.base.position.y+=before.delta
    out.push({frame:i,ground,before,after})
  }
  return out
}`
fs.writeFileSync(out+'base/gaps.mjs',src+contactTest)
const g=await import(out+'base/gaps.mjs')
const result=g.gaps()
fs.writeFileSync(root+'research/video/contacts.json',JSON.stringify(result,null,2)+'\n')
console.log('entrance',...['min','max'].map(fn=>Math[fn](...result.map(r=>r.before.pixels))))
