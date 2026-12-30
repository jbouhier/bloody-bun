// Blood supplies the fragment shader and the time-to-length curve.
// Use a single context, with one viewport per visible line.
type Lines = WebAssembly.Exports & {
  memory: WebAssembly.Memory
  __wasm_call_ctors(): void
  blood_alloc(size: number, alignment: number): number
  shader(ptr: number, capacity: number): number
  extent(ratio: number, row: number, elapsed: number): number
}

function program(gl: WebGL2RenderingContext, fragment: string) {
  const pipeline = gl.createProgram()!
  function attach(type: number, source: string) {
    const stage = gl.createShader(type)!
    gl.shaderSource(stage, source)
    gl.compileShader(stage)
    gl.attachShader(pipeline, stage)
    gl.deleteShader(stage)
  }
  attach(
    gl.VERTEX_SHADER,
    `#version 300 es
    out vec2 uv;
    void main() {
      uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
    }`,
  )
  attach(gl.FRAGMENT_SHADER, fragment)
  gl.linkProgram(pipeline)
  if (!gl.getProgramParameter(pipeline, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(pipeline) || 'Benchmark shader failed')
  gl.useProgram(pipeline)
  return gl.getUniformLocation(pipeline, 'line')!
}

export async function benchLines(section: HTMLElement) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('webgl2', { antialias: false, depth: false })
  if (!context) return
  const gl = context
  const response = await fetch(import.meta.env.BASE_URL + 'bench.wasm')
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
  const engine = instance.exports as Lines
  engine.__wasm_call_ctors()
  const capacity = 4096
  const ptr = engine.blood_alloc(capacity, 16)
  const size = engine.shader(ptr, capacity)
  const source = new TextDecoder().decode(new Uint8Array(engine.memory.buffer, ptr, size))
  let uniform = program(gl, source)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let chart: HTMLElement
  let visible = false
  let start = 0
  let last = 0
  let frame = 0
  let scale = 1
  let bars: { bottom: number; height: number; width: number; ratio: number; sign: number }[] = []

  function draw(now: number) {
    if (!visible || document.hidden || gl.isContextLost()) return
    const elapsed = reduced.matches ? -1 : Math.max(0, now - start) / 1000
    if (!reduced.matches) frame = requestAnimationFrame(draw)
    // Full rate for the reveal, then 30 Hz for the slow ink movement.
    if (elapsed > 1 && now - last < 32) return
    last = now
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const [i, bar] of bars.entries()) {
      const extent = engine.extent(bar.ratio, i, elapsed)
      gl.viewport(0, bar.bottom, canvas.width, bar.height)
      gl.uniform4f(
        uniform,
        bar.width,
        bar.height / scale,
        bar.sign * extent * bar.width,
        i * 2.7 + elapsed * 1.5,
      )
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    if (!chart.hasAttribute('data-rendered')) chart.dataset.rendered = ''
  }

  function refresh() {
    cancelAnimationFrame(frame)
    last = 0
    draw(performance.now())
  }
  function layout() {
    const tracks = [...chart.querySelectorAll<HTMLElement>('.track-line')]
    const boxes = tracks.map((track) => track.getBoundingClientRect())
    const first = boxes[0]
    if (!first?.width) return
    const bounds = chart.getBoundingClientRect()
    const bottom = boxes.at(-1)!.bottom
    const height = bottom - first.top
    scale = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(first.width * scale)
    canvas.height = Math.round(height * scale)
    Object.assign(canvas.style, {
      position: 'absolute',
      pointerEvents: 'none',
      left: first.left - bounds.left + 'px',
      top: first.top - bounds.top - chart.clientTop + 'px',
      width: first.width + 'px',
      height: height + 'px',
    })
    bars = tracks.map((track, i) => ({
      bottom: Math.round((bottom - boxes[i].bottom) * scale),
      height: Math.round(boxes[i].height * scale),
      width: first.width,
      ratio: Number(track.dataset.ratio),
      sign: track.parentElement!.dataset.winner === 'bbun' ? 1 : -1,
    }))
    refresh()
  }
  const resize = new ResizeObserver(layout)
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) start = performance.now()
    refresh()
  })
  function select() {
    resize.disconnect()
    viewport.disconnect()
    if (chart) delete chart.dataset.rendered
    chart = section.querySelector<HTMLElement>('[role=tabpanel]:not([hidden]) .chart')!
    chart.append(canvas)
    start = performance.now()
    resize.observe(chart)
    viewport.observe(chart)
    layout()
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    cancelAnimationFrame(frame)
    delete chart.dataset.rendered
  })
  canvas.addEventListener('webglcontextrestored', () => {
    uniform = program(gl, source)
    refresh()
  })
  reduced.addEventListener('change', refresh)
  document.addEventListener('visibilitychange', refresh)
  section.addEventListener('bench-select', select)
  select()
}
