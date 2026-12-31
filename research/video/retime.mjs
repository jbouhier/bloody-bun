// Counterfactual experiment on a COPY of the existing mixer. Timestamp the
// strongest 10 ms window of each isolated transformed cue. One sample tick
// is 1/48000 s. Record the first -12 dB window separately for sensitivity.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root = fileURLToPath(new URL('../../',import.meta.url))
const out = root+'build/video-lab/'
const full = root+'build/lab/full/'
const events = JSON.parse(fs.readFileSync(root+'research/video/events.json'))
const original = fs.readFileSync(root+'site/film/feature/recut.mjs','utf8')
process.env.FOUNDRY=root+'site/film/foundry/'
process.env.STEMS=full
function anchor(buf) {
  // Evaluate overlapping windows at a 1 ms stride.
  let p=[0]
  for(let i=0;i<buf.length;i+=2)p.push(p.at(-1)+buf[i]**2+buf[i+1]**2)
  let energies=[]
  for(let i=0;i+480<p.length;i+=48)energies.push(p[i+480]-p[i])
  let max=Math.max(...energies)
  if(!(max>0))throw Error('Empty cue')
  return [energies.indexOf(max)*48+240,energies.findIndex(e=>e>=max*10**(-1.2))*48+240]
}
for (const mode of ['replay','aligned','edited']) {
  const dir = out+mode+'/'
  fs.mkdirSync(dir,{recursive:true})
  const hook='let gain=10**(db/20)/peak'
  assert.equal(original.split(hook).length,2)
  const measure=`
  let [mark,early]=anchor(buf)
  let occurrence=cues.filter(c=>c.label===label).length+1
  let event=events.find(e=>e[0]===label&&e[1]===occurrence)
  if(event&&mode==='edited'){
    // Keep the small touch at the beginning of the switch take. Remove the
    // unrelated second hit. For the other cues, trim to the intended impact.
    let hit=label==='stop switch'?early:mark
    for(let i=0;i<n;i++){
      let head=ramp((i-hit+1440)/480)
      let end=label==='stop switch'?ramp((hit+6720-i)/1920):1
      buf[i*2]*=head*end
      buf[i*2+1]*=head*end
    }
    ;[mark,early]=anchor(buf)
  }
  if(event&&mode!=='replay')time=(event[2]*2000-mark)/48000
  let start=Math.round(time*rate)
  if(start<0||start+n>fx.length/2)throw Error(label)
  if(event)results.push({label,occurrence,target:event[2],start,mark,early,
    peakErrorSamples:start+mark-event[2]*2000,earlyErrorSamples:start+early-event[2]*2000})
  `
  const modified='const results=[],events='+JSON.stringify(events)+',mode='+JSON.stringify(mode)+'\n'+anchor.toString()+'\n'+
    original.replace(hook,measure+hook)+'\nfs.writeFileSync("markers.json",JSON.stringify(results,null,2))'
  fs.writeFileSync(dir+'study.mjs',modified)
  process.chdir(dir)
  await import(dir+'study.mjs')
  const rows=JSON.parse(fs.readFileSync('markers.json'))
  assert.equal(rows.length,events.length)
  if(mode==='replay'){
    for(const k of ['training','wordless'])assert(fs.readFileSync(k+'.wav').equals(fs.readFileSync(full+k+'.wav')),k+' mismatch')
    assert(fs.readFileSync('foley-edit.wav').equals(fs.readFileSync(full+'remix/foley-edit.wav')))
  }
  console.log(mode,rows.map(r=>[r.label,r.target,r.peakErrorSamples/48,r.earlyErrorSamples/48]))
}
