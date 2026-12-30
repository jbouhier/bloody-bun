import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { bracketMatching, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { Compartment, EditorState } from '@codemirror/state'
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
} from '@codemirror/view'
import { tags } from '@lezer/highlight'

import { rush, tone } from './sound'

const panel = document.getElementById('playground')!
const examples = [
  {
    lang: 'js',
    source: `const messages = [
  "Hello, <world>!",
  "Blood & JavaScript",
  "東京 🐇"
]

for (const message of messages) {
  console.log(Bun.escapeHTML(message))
}`,
  },
  {
    lang: 'ts',
    source: `type Run = { name: string; ms: number }

const runs: Run[] = [
  { name: "cold", ms: 8.25 },
  { name: "warm", ms: 5.2 }
]

const fastest = (a: Run, b: Run) =>
  a.ms < b.ms ? a : b

console.log("Fastest", runs.reduce(fastest).name)`,
  },
  {
    lang: 'js',
    source: `for (let i = 0; i < 12; i++) {
  const x = Math.round(10 + 10 * Math.sin(i / 2))
  console.log(" ".repeat(x) + "✦")
}`,
  },
  { lang: 'js', source: '' },
]
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const run = $<HTMLButtonElement>('run'),
  status = $('status'),
  out = panel.querySelector('pre')!
const monitor = document.querySelector('.monitor')!,
  example = $<HTMLSelectElement>('example')
const language = new Compartment()
let lang = 'js',
  native = false,
  active = false,
  serial = 0
let worker: Worker | undefined,
  controller: AbortController | undefined,
  timer = 0
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-lang]')]
const theme = EditorView.theme(
  {
    '&': { height: '100%', fontSize: 'clamp(14px,1.18vw,17px)', color: '#f7eee8' },
    '.cm-scroller': { fontFamily: '"Space Mono",monospace', lineHeight: '1.8' },
    '.cm-content': { padding: '1.15em 0', caretColor: '#ff3753' },
    '.cm-line': { padding: '0 .9em' },
    '.cm-gutters': {
      backgroundColor: 'transparent',
      border: 'none',
      color: '#797977',
      paddingLeft: '.6em',
    },
    '.cm-activeLine': { background: '#ffffff08' },
    '.cm-cursor': { borderLeftColor: '#ff3753' },
    '&.cm-focused': { outline: '1px solid #b43148', outlineOffset: '-1px' },
    '&.cm-focused .cm-selectionBackground,.cm-selectionBackground': { background: '#6e2837' },
  },
  { dark: true },
)
const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.operator], color: '#ff566c' },
  { tag: tags.string, color: '#efe1c3' },
  { tag: [tags.number, tags.bool], color: '#f7a7d0' },
  { tag: [tags.typeName, tags.propertyName], color: '#b3cacd' },
  { tag: tags.comment, color: '#aaa1a2', fontStyle: 'italic' },
])
function state(source: string) {
  return EditorState.create({
    doc: source,
    extensions: [
      theme,
      syntaxHighlighting(highlight),
      language.of(javascript({ typescript: lang === 'ts' })),
      lineNumbers(),
      highlightActiveLine(),
      bracketMatching(),
      history(),
      drawSelection(),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'Source code' }),
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
    ],
  })
}
const view = new EditorView({ parent: $('editor'), state: state(examples[0].source) })
function stop() {
  ++serial
  worker?.terminate()
  controller?.abort()
  clearTimeout(timer)
  active = false
  run.innerText = 'Run ▶'
  monitor.classList.remove('running', 'done')
}
function clear() {
  stop()
  out.textContent = ''
  $('idle').hidden = false
  $('idle').querySelector('span')!.textContent = 'Press Run to see output'
  status.innerText = 'Ready'
}
function change(next: string, source?: string) {
  clear()
  lang = next
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.lang === lang))
  if (source !== undefined) view.setState(state(source))
  else view.dispatch({ effects: language.reconfigure(javascript({ typescript: lang === 'ts' })) })
}
for (const b of buttons) b.onclick = () => change(b.dataset.lang!)
function load() {
  const item = examples[example.selectedIndex]
  change(item.lang, item.source)
}
example.onchange = load
$('reset').onclick = load
$('clear').onclick = clear
const fits = (s: string) => new TextEncoder().encode(s).length <= 16384
$('share').onclick = async () => {
  const source = view.state.doc.toString()
  if (!fits(source)) {
    status.innerText = 'Share up to 16 KiB of source.'
    return
  }
  const url = new URL(location.href)
  url.hash = new URLSearchParams({ lang, source }).toString()
  window.history.replaceState(null, '', url)
  try {
    await navigator.clipboard.writeText(url.href)
    status.innerText = 'Link copied. Anyone with it can read the code.'
  } catch {
    status.innerText = 'Copy the link from the address bar.'
  }
}
function restore() {
  const params = new URLSearchParams(location.hash.slice(1)),
    source = params.get('source')
  if (source === null || !fits(source)) return
  if (panel.classList.contains('embedded')) panel.scrollIntoView()
  example.selectedIndex = 3
  change(params.get('lang') === 'ts' ? 'ts' : 'js', source)
  status.innerText = 'Shared code. Review before running.'
}
restore()
window.addEventListener('hashchange', restore)
function execute() {
  if (run.disabled) return
  if (active) {
    clear()
    status.innerText = 'Stopped'
    return
  }
  const source = view.state.doc.toString()
  if (!fits(source)) {
    status.innerText = 'Run up to 16 KiB of source.'
    return
  }
  clear()
  active = true
  const id = serial
  run.innerText = 'Stop ■'
  status.innerText = 'Running…'
  monitor.classList.add('running')
  $('idle').querySelector('span')!.textContent = 'Running…'
  rush(0.24)
  tone(200, 550, 0.16)
  const started = performance.now()
  function finish(data: { error?: string; output?: string }) {
    if (serial !== id) return
    stop()
    monitor.classList.add('done')
    $('idle').hidden = true
    out.classList.toggle('error', !!data.error)
    out.textContent = data.error || data.output || 'No output. Try console.log().'
    $('screen').scrollTop = 0
    status.innerText =
      (data.error ? 'Error' : 'Finished') +
      ' · ' +
      Math.round(performance.now() - started) +
      ' ms including setup'
    tone(data.error ? 250 : 540, data.error ? 60 : 1120, 0.25, 0.07, 'triangle')
  }
  timer = window.setTimeout(() => finish({ error: 'Execution timed out.' }), 3500)
  if (native) {
    controller = new AbortController()
    fetch('/play/run', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'X-Bbun-Play': '1' },
      body: JSON.stringify({ source, lang }),
    })
      .then((r) => r.json())
      .then(finish)
      .catch(() => finish({ error: 'Native runner unavailable.' }))
  } else {
    worker = new Worker(new URL('./play.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => finish(e.data)
    worker.onerror = () => finish({ error: 'Could not start the browser engine.' })
    worker.postMessage({ source, lang })
  }
}
run.onclick = execute
document.addEventListener('keydown', (e) => {
  if (panel.classList.contains('embedded') && !panel.contains(document.activeElement)) return
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault()
    if (!active) execute()
  }
})
async function initialize() {
  if (location.hostname === '127.0.0.1') {
    try {
      const response = await fetch('/play/engine.json', { signal: AbortSignal.timeout(1500) })
      if (response.ok) {
        const info = await response.json()
        if (info.engine === 'bbun') {
          native = true
          $('engine').innerText = 'bbun ' + info.version + ' · local'
          $('scope').innerText = 'Local bbun running the Blood interpreter. Run trusted code only.'
        }
      }
    } catch {
      // Keep the browser runtime when the local server is unavailable.
    }
  }
  run.disabled = false
}
initialize()
