import data from '../public/results.json'
import modules from '../public/modules.json'
import bundles from '../public/bundles.json'
const comparisons=[
  {source:bundles,id:'bundle',title:'Single-file builds',unit:'milliseconds per build',label:'Graph',
    caseName:'graphs',precision:2,anchor:'reusing-the-first-syntax-tree',link:'Parser counts',
    note:'Each build starts a fresh process and writes a new output file. The chain has 33 TypeScript files. The other graphs have 32 branches sharing one dependency. Every output ran on Bun. Both bbun versions produced identical bytes.'},
  {source:modules,id:'module',title:'Repeated imports',unit:'nanoseconds per request',label:'Module',
    caseName:'cached loads',precision:1,anchor:'repeated-module-loads',link:'Inside the cache',
    note:`Each process loads one module before timing ${modules.iterations} requests from the same file. We check that every request returns the same object. Dynamic import includes awaiting the promise. Startup and the initial load are excluded.`}
].map(item=>({...item,rows:item.source.results.map(row=>({...row,times:row.samples.map(samples=>{
  const a=samples.toSorted((x,y)=>x-y)
  return (a[49]+a[50])/2
})}))}))
import html from '../public/escape.json'
import isolated from '../public/escape-isolated.json'
import reversed from '../public/escape-reverse.json'
import boundary from '../public/escape-boundary.json'
const profiles=[isolated,html,reversed,boundary].map((source,i)=>{
  const rows=(source===boundary?boundary:html).results.map(({name})=>{
    const row=source.results.find(r=>r.name===name)!
    return {name,times:row.samples.map(samples=>{
      const sorted=samples.toSorted((a,b)=>a-b)
      return (sorted[49]+sorted[50])/2
    })}
  })
  return {rows,wins:rows.filter(r=>r.times[2]<r.times[0]).length,
    label:['ISOLATED','ORIGINAL','REVERSED','SHORT'][i],
    url:['escape-isolated.json','escape.json','escape-reverse.json','escape-boundary.json'][i],
    note:['Each input gets a fresh process.','All inputs share a process, starting with short plain text.','All inputs share a process, starting with dense UTF-16.','Separate short-string tests around the 16-unit cutoff. Wide inputs use non-Latin characters.'][i]}
})
import packages from '../public/packages.json'
const repo='https://github.com/jbouhier/bloody-bun'
const packageCases: Record<string,[string,string,string]> = {
 install:['Fresh install','bbun install','Start with an empty cache and a manifest that requests one package with one dependency.'],
 locked:['Cached restore','bbun install','Restore a missing node_modules tree with a populated cache and lockfile.'],
 add:['Add','bbun add bbun-example-pkg','Add a package to an empty project and verify both installed versions.'],
 remove:['Remove','bbun remove bbun-example-pkg','Remove the direct package and verify that its dependency was pruned.'],
 update:['Update','bbun update bbun-example-pkg','Upgrade the installed version from 1.0.0 to 1.1.0 within a caret range.']
}
const groups=[data.results,packages.results.map(({cmd,samples})=>({
 name:packageCases[cmd][0],code:packageCases[cmd][1],expected:packageCases[cmd][2],samples,file:undefined
}))].map(entries=>entries.map(({name,code,samples,expected,file})=>({
  samples,file,peak:Math.max(...samples.flat()),
  name,code,expected,values:samples.map(s=>{
    const a=s.toSorted((x,y)=>x-y)
    return [(a[49]+a[50])/2,a[94],a.reduce((p,q)=>p+q)/a.length]
  })
})))
const wins=groups.map(rows=>rows.filter(row=>row.values[1][0]<row.values[0][0]).length)
const maxima=groups.map(rows=>Math.max(...rows.flatMap(r=>r.values.map(v=>v[0]))))

export {repo,groups,wins,maxima,comparisons,profiles,html,packages,data}

function suite(label:string, id:string, file:string, source:typeof data | typeof packages | typeof bundles | typeof modules | typeof isolated,
  unit:string, context:string, rows:{name:string,times:number[]}[]) {
  const pairs=rows.map(({name,times})=>({name,values:[times.at(-1)!,times[0]]}))
  return {label,id,file,unit,context,rows:pairs,source,
    wins:pairs.filter(({values})=>values[0]<values[1]).length}
}

const medians=(i:number)=>groups[i].map(({name,values})=>({name,times:values.map(v=>v[0])}))
export const suites=[
  suite('Runtime','bench','results',data,'ms','runtime tests',medians(0)),
  suite('Packages','package-bench','packages',packages,'ms','local registry tests',medians(1)),
  suite('Build','bundle-bench','bundles',bundles,'ms','single-file builds',comparisons[0].rows),
  suite('Imports','module-bench','modules',modules,'ns','cached imports',comparisons[1].rows),
  suite('HTML','escape-bench','escape-isolated',isolated,'ns','isolated HTML tests',profiles[0].rows)
]
