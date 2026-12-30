import assert from 'node:assert/strict'

const root = '../build/pages'
const base = '/bloody-bun/'
const downloads = 'https://github.com/notacatco/bloody-bun/releases/latest/download/'
const files = new Map()
for (const path of new Bun.Glob('**/*').scanSync(root)) {
  files.set(
    base + path.replace(/index\.html$/, '').replaceAll('\\', '/'),
    Bun.file(root + '/' + path),
  )
}

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request) {
    const file = files.get(new URL(request.url).pathname)
    return file ? new Response(file) : new Response(null, { status: 404 })
  },
})

try {
  const url = new URL(base, server.url).href
  const script = `(() => {
    const choices = {}
    for (const button of document.querySelectorAll('#install [data-target]')) {
      button.click()
      choices[button.dataset.target] = document.querySelector('#binary').href
    }
    return { heading: document.querySelector('.intro h1').innerText, choices }
  })()`
  const output = await Bun.$`blood-browser eval ${url} --wait-until load --script ${script}`.json()
  assert.deepEqual(output, {
    heading: 'BLOODY BUN',
    choices: {
      linux: downloads + 'bbun-linux-x86_64.tar.gz',
      macos: downloads + 'bbun-macos-arm64.tar.gz',
      windows: downloads + 'bbun-windows-x86_64.zip',
    },
  })
  console.log('Blood Browser passed homepage and platform download checks')
} finally {
  server.stop(true)
}
