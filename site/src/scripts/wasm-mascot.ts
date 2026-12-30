import { butcher } from './butcher'
import { gaze } from './gaze'
import { knockout, loadKnockout } from './sound'

// Blood owns the framebuffer. The host forwards input and presents RGBA frames.
type Renderer = WebAssembly.Exports & {
  memory: WebAssembly.Memory
  __wasm_call_ctors: () => void
  blood_alloc: (bytes: number, alignment: number) => number
  carve: (
    ptr: number,
    length: number,
    state: number,
    capacity: number,
    time: number,
    serial: number,
    points: number,
    size: number,
    preview: number,
    reduced: number,
  ) => number
  simulate: (
    ptr: number,
    length: number,
    state: number,
    capacity: number,
    mode: number,
    time: number,
    serial: number,
    aim: number,
    drag: number,
    lift: number,
    reduced: number,
  ) => void
  render: (
    ptr: number,
    length: number,
    mode: number,
    time: number,
    age: number,
    hits: number,
    reduced: number,
  ) => void
}
export function wasmMascot(
  button: HTMLButtonElement,
  canvas: HTMLCanvasElement,
  reduce: MediaQueryList,
  wake: () => void,
) {
  const mode = Number(canvas.dataset.bun)
  const simulation = mode >= 9
  const hint =
    mode === 17
      ? 'Slice me!'
      : (['Squish me!', 'Smash me!', 'Chop me!', 'Pierce me!', 'Slice me!', 'Split me!'][
          mode - 7
        ] ?? 'Chop me!')
  button.closest('.orbit')!.querySelector('.hint span')!.textContent = hint
  button.title =
    mode === 17
      ? 'Click to chop, drag to slice'
      : mode === 9 || mode >= 13
        ? 'Click to chop, drag to stretch'
        : simulation
          ? 'Click to chop'
          : 'Drag to throw'
  button.setAttribute('aria-label', hint + ' Enter to chop. ' + button.title)
  const ctx = canvas.getContext('2d')!
  const count = canvas.width * canvas.height
  let engine: Renderer, ptr: number, frame: ImageData
  let hits = 0,
    last = -10000,
    timer = 0
  const logoPixels = 636 * 470
  const capacity = mode === 17 ? 610200 + logoPixels : 28000 + (mode >= 13 ? 636 * 470 : 0)
  let previewing = false,
    points = 0
  let path = [318, 215]
  let input: Float64Array
  const trail: { x: number; y: number; time: number }[] = []
  let updateFace: ((time: number) => void) | undefined
  let swing: (() => void) | undefined
  let slash: HTMLCanvasElement
  let silhouette: Uint8ClampedArray
  function touchesMascot() {
    if (!silhouette) return false
    // Sample the entire stroke so a fast swipe can cross between pointer events.
    for (let i = 0; i < path.length; i += 2) {
      const x = path[i],
        y = path[i + 1]
      const dx = (path[i + 2] ?? x) - x,
        dy = (path[i + 3] ?? y) - y
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4))
      for (let j = 0; j < steps; j++) {
        const u = Math.floor(x + (dx * j) / steps),
          v = Math.floor(y + (dy * j) / steps)
        if (u >= 0 && u < 636 && v >= 0 && v < 470 && silhouette[(v * 636 + u) * 4 + 3])
          return true
      }
    }
    return false
  }
  function drawSlash(t: number) {
    if (!trail.length && slash.hidden) return
    const ctx = slash.getContext('2d')!
    ctx.clearRect(0, 0, slash.width, slash.height)
    slash.hidden = true
    if (reduce.matches) {
      trail.length = 0
      return
    }
    const lifetime = 155
    while (trail.length && t - trail[0].time > lifetime) trail.shift()
    if (trail.length < 2) return
    const r = button.getBoundingClientRect()
    const d = Math.min(devicePixelRatio, 2)
    if (slash.width !== Math.round(innerWidth * d)) slash.width = Math.round(innerWidth * d)
    if (slash.height !== Math.round(innerHeight * d)) slash.height = Math.round(innerHeight * d)
    slash.hidden = false
    ctx.save()
    ctx.scale(d, d)
    ctx.translate(r.left, r.top)
    // Draw in CSS pixels so the line stays hairline-thin at every hero size.
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#fff1d8'
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1],
        b = trail[i]
      const life = 1 - Math.max(0, t - b.time) / lifetime
      if (life <= 0) continue
      ctx.globalAlpha = life
      ctx.lineWidth = 1.8 * Math.sqrt(i / (trail.length - 1))
      ctx.beginPath()
      ctx.moveTo((a.x * r.width) / 636, (a.y * r.height) / 470)
      ctx.lineTo((b.x * r.width) / 636, (b.y * r.height) / 470)
      ctx.stroke()
    }
    ctx.restore()
  }
  function extend(point: { x: number; y: number }) {
    if (path.length >= 8192) path.splice(-2)
    path.push(point.x, point.y)
  }
  let state = 0,
    aim = 318,
    drag = 0,
    lift = 0
  async function init() {
    const response = await fetch(import.meta.env.BASE_URL + 'mascot.wasm?skin=orbit')
    if (!response.ok) throw new Error('Blood renderer unavailable')
    const { instance } = await WebAssembly.instantiate(await response.arrayBuffer())
    engine = instance.exports as Renderer
    engine.__wasm_call_ctors()
    ptr = engine.blood_alloc(count * 4, 16)
    if (!ptr) throw new Error('Could not allocate mascot frame')
    if (simulation) {
      state = engine.blood_alloc(capacity * 8, 16)
      if (!state) throw new Error('Could not allocate simulation')
      new Float64Array(engine.memory.buffer, state, capacity).fill(0)
    }
    if (mode === 17) {
      points = engine.blood_alloc(8192 * 8, 16)
      if (!points) throw new Error('Could not allocate stroke')
      input = new Float64Array(engine.memory.buffer, points, 8192)
      // Rasterize both poses from the same SVG before applying any cuts.
      const material = new Float64Array(engine.memory.buffer, state, capacity)
      const url = import.meta.env.BASE_URL + 'bun.svg?orbit-face'
      const source = await (await fetch(url)).text()
      const svg = new DOMParser().parseFromString(source, 'image/svg+xml')
      // Compress around the eye center in the logo's local coordinates, before rotation.
      svg
        .getElementById('eyes')!
        .setAttribute('transform', 'translate(0 -63) scale(1 .16) translate(0 63)')
      svg.querySelector('#eye circle')?.remove()
      const closed =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(new XMLSerializer().serializeToString(svg))
      for (const [pose, offset] of [
        [url, 28000],
        [closed, 610200],
      ] as const) {
        const logo = new Image()
        logo.src = pose
        await logo.decode()
        ctx.clearRect(0, 0, 636, 470)
        ctx.drawImage(logo, 0, 0, 636, 470)
        const pixels = ctx.getImageData(0, 0, 636, 470).data
        material.set(new Uint32Array(pixels.buffer), offset)
      }
      updateFace = await gaze(button, svg, material, reduce)
    }
    frame = new ImageData(
      new Uint8ClampedArray(engine.memory.buffer as ArrayBuffer, ptr, count * 4),
      canvas.width,
      canvas.height,
    )
    if (mode === 17) {
      swing = butcher(button, reduce)
      slash = document.createElement('canvas')
      slash.id = 'slash'
      slash.setAttribute('aria-hidden', 'true')
      slash.style.cssText =
        'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998'
      slash.hidden = true
      document.body.append(slash)
      button.removeAttribute('title')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    wake()
  }
  void init().catch(() => {
    button.closest('.orbit')!.querySelector('.hint span')!.textContent = 'Retry?'
    button.setAttribute('aria-label', 'Retry loading mascot')
    button.addEventListener('click', () => location.reload(), { once: true })
  })
  function draw(t: number) {
    if (!frame) return
    const age = reduce.matches ? 0.75 : Math.max(0, t - last) / 1000
    if (mode === 17) {
      updateFace?.(t)
      input.set(path)
      if (
        engine.carve(
          ptr,
          count,
          state,
          capacity,
          t / 1000,
          hits,
          points,
          path.length,
          Number(previewing),
          Number(reduce.matches),
        )
      )
        knockout()
    } else if (simulation)
      engine.simulate(
        ptr,
        count,
        state,
        capacity,
        mode,
        t / 1000,
        hits,
        aim,
        drag,
        lift,
        Number(reduce.matches),
      )
    else engine.render(ptr, count, mode, t / 1000, age, hits, Number(reduce.matches))
    ctx.putImageData(frame, 0, 0)
    if (mode === 17) {
      silhouette ??= frame.data.slice(190 * 636 * 4)
      drawSlash(t)
    }
  }
  function preview(a?: { x: number; y: number }, b?: { x: number; y: number }) {
    if (a && b) {
      if (!previewing) {
        path = [a.x, a.y]
        trail.length = 0
      }
      const time = performance.now()
      if (!trail.length) trail.push({ x: path.at(-2)!, y: path.at(-1)!, time })
      trail.push({ ...b, time })
      extend(b)
    } else trail.length = 0
    previewing = !!a && !!b
    wake()
  }
  function hit(at?: { x: number; y: number }, start?: { x: number; y: number }) {
    if (mode === 17) {
      if (start && at) {
        if (!previewing) path = [start.x, start.y]
        extend(at)
      } else path = [at?.x ?? 318, at?.y ?? 215]
      previewing = false
      if (!touchesMascot()) {
        wake()
        return false
      }
      if (at && !start) swing?.()
      void loadKnockout()
    }
    if (simulation) {
      aim = at?.x ?? 318
      hits++
      wake()
      clearTimeout(timer)
      timer = window.setTimeout(wake, mode === 17 ? 8100 : 7100)
      if (mode === 17 && reduce.matches) window.setTimeout(wake, 1850)
      return
    }
    if (hits === 5) return
    hits++
    last = performance.now()
    clearTimeout(timer)
    timer = window.setTimeout(
      () => {
        hits = 0
        last = -10000
        wake()
      },
      hits === 5 ? 1500 : 6000,
    )
    wake()
  }
  function stretch(x: number, y: number) {
    drag = x
    lift = Math.max(-130, Math.min(130, y))
    wake()
  }
  return { mode, draw, hit, stretch, preview }
}
