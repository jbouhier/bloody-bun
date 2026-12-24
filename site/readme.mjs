import {launch} from './browser.mjs'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
const shell=[['run','bench/fixtures/typescript.ts'],['test','bench/fixtures/suite.ts'],['-p','6 * 7']]
const transcript=shell.map(args=>({
  command:'bbun '+args.map(s=>s.includes(' ')?JSON.stringify(s):s).join(' '),
  output:execFileSync('./bbun',args,{cwd:'..',encoding:'utf8'}).trim()
}))
const browser=await launch()
try{
 const page=await browser.newPage({viewport:{width:1440,height:496}})
 const font=readFileSync('node_modules/@fontsource/space-mono/files/space-mono-latin-400-normal.woff2').toString('base64')
 await page.setContent(`<style>
 @font-face{font-family:mono;src:url(data:font/woff2;base64,${font})}
 body{background:#0c0a0b;color:#ffefe9;font:30px/1.62 mono;margin:0;padding:35px 60px}
 header{display:flex;gap:12px;align-items:center;margin-bottom:30px;padding-bottom:24px;border-bottom:1px solid #42222a}
 header:after{content:"bbun  /  terminal";margin-left:auto;color:#aba1a2;font-size:23px}
 i{background:#eb1e3f;width:17px;height:17px;border-radius:50%}i+i{opacity:.6}i+i+i{opacity:.25}
 b{color:#ff2945}p{margin:0 0 20px;color:#b4aaa8}span{color:#f6efef}
 </style><header><i></i><i></i><i></i></header>`)
 await page.evaluate(async lines=>{
  for(const line of lines){
   const p=document.createElement('p'),prompt=document.createElement('b'),command=document.createElement('span')
   prompt.textContent='$ '
   command.textContent=line.command
   p.append(prompt,command,document.createElement('br'),line.output)
   document.body.append(p)
  }
  await document.fonts.ready
 },transcript)
 await page.screenshot({path:'../docs/assets/terminal.png'})
}finally{await browser.close()}
