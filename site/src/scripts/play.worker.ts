import variant from '@jitl/quickjs-singlefile-cjs-release-sync'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import { transform } from 'sucrase'

self.onmessage = async ({ data: { source, lang } }) => {
  try {
    const code = lang === 'ts' ? transform(source, { transforms: ['typescript'] }).code : source
    const engine = await newQuickJSWASMModuleFromVariant(variant)
    const vm = engine.newContext()
    vm.runtime.setMemoryLimit(24 * 1024 * 1024)
    vm.runtime.setMaxStackSize(512 * 1024)
    const end = performance.now() + 1800
    vm.runtime.setInterruptHandler(() => performance.now() > end)
    let output = ''
    const write = vm.newFunction('write', (line) => {
      const text = vm.getString(line)
      if (text.length + output.length > 16384) throw Error('Output exceeded 16K characters.')
      output += text + '\n'
    })
    vm.setProp(vm.global, 'write', write)
    write.dispose()
    const init = vm.evalCode(`
     {
       const print=(...xs)=>write(xs.map(String).join(' '))
       globalThis.console={log:print,error:print,warn:print,info:print}
       const entities={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"}
       globalThis.Bun={escapeHTML:x=>String(x).replace(/[&<>"']/g,c=>entities[c])}
     }`)
    vm.unwrapResult(init).dispose()
    const result = vm.evalCode(code, 'main.' + lang, { type: 'global' })
    if (result.error) throw Error(vm.getString(result.error))
    result.value.dispose()
    const jobs = vm.runtime.executePendingJobs()
    if (jobs.error) throw Error(vm.getString(jobs.error))
    self.postMessage({ output })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    self.postMessage({
      error: message.includes('interrupted') ? 'Stopped after 2 seconds.' : message,
    })
  }
}
