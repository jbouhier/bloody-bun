import { chops } from './chops'
import { bounce, chop, grab } from './sound'
import { wasmMascot } from './wasm-mascot'

// Paint the ink once per size. Draw the drips on top.
const canvas = document.querySelector<HTMLCanvasElement>('#sky')!
const ctx = canvas.getContext('2d')!
const stage = canvas.parentElement!
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let w = 0,
  h = 0,
  phase = 0,
  hoverX = 0,
  hoverY = 0,
  x = 0,
  y = 0,
  visible = false,
  frame = 0
const pattern = 1 + Math.floor(Math.random() * 2147483645)
let seed = pattern
const random = () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const ink = document.createElement('canvas')
const poster = stage.closest<HTMLElement>('.poster')!
const rivulets: { x: number; y: number; r: number; length: number; period: number }[] = []
function splatter() {
  seed = pattern
  rivulets.length = 0
  ink.width = canvas.width
  ink.height = canvas.height
  const c = ink.getContext('2d')!
  c.translate(ink.width / 2, ink.height / 2)
  c.scale(ink.width / 560, ink.width / 560)
  c.fillStyle = '#df0521'
  // Long tapering streaks with pools at their tips.
  for (let i = 0; i < 32; i++) {
    c.save()
    const angle = random() * tau
    c.rotate(angle)
    const r = 158 + random() * 94,
      d = 2 + random() ** 3 * 14
    c.beginPath()
    if (d > 5 && Math.abs(Math.cos(angle) * r) > 145) {
      rivulets.push({
        x: Math.cos(angle) * r,
        y: Math.sin(angle) * r,
        r: d * 0.54,
        length: 35 + d * 4,
        period: 3 + d * 0.37,
      })
    }
    c.moveTo(70, -36)
    c.quadraticCurveTo(r - 40, 2, r, -d)
    c.arc(r, 0, d, -Math.PI / 2, Math.PI / 2)
    c.quadraticCurveTo(r - 40, -2, 70, 36)
    c.fill()
    c.restore()
  }
  for (let i = 0; i < 245; i++) {
    const a = random() * tau,
      r = 160 + random() * 110,
      d = 0.6 + random() ** 5 * 7
    c.beginPath()
    c.ellipse(Math.cos(a) * r, Math.sin(a) * r, d * (1 + random()), d, a, 0, tau)
    c.fill()
  }
}
const tau = Math.PI * 2
const accent = '#fe2a47'
const mascot = stage.querySelector<HTMLButtonElement>('#mascot')!
const img = mascot.querySelector<HTMLImageElement | HTMLCanvasElement>('img,canvas[data-bun]')!
const gear = mascot.querySelector<SVGElement>('.gear')!
const classic = img instanceof HTMLImageElement ? chops(mascot, img, reduce, start) : null
const game = classic ?? wasmMascot(mascot, img as HTMLCanvasElement, reduce, start)
const soft = game.mode === 9 || (game.mode >= 13 && game.mode <= 16)
const cursor =
  (game.mode >= 10 && !soft) || game.mode === 2
    ? 'crosshair'
    : game.mode === 5
      ? 'pointer'
      : 'grab'
const doll = img.parentElement!
function local(e: MouseEvent) {
  const r = mascot.getBoundingClientRect()
  const transform = getComputedStyle(doll).transform
  const inverse = transform === 'none' ? new DOMMatrix() : new DOMMatrix(transform).inverse()
  const p = inverse.transformPoint({
    x: e.clientX - r.left - r.width / 2,
    y: e.clientY - r.top - r.height / 2,
  })
  return { x: 318 + (p.x * 636) / r.width, y: 235 + (p.y * 470) / r.height }
}
let first = { x: 0, y: 0 },
  fragment = false
mascot.style.touchAction = 'none'
mascot.style.cursor = cursor
img.draggable = false
img.style.pointerEvents = 'none'
let px = 0,
  py = 0,
  vx = 0,
  vy = 0,
  previous = 0,
  contact = 0
let hold: { id: number; x: number; y: number; time: number; moved: boolean } | null = null
const trail: { x: number; y: number; time: number }[] = []
const clamp = (v: number, k: number) => Math.min(k, Math.max(-k, v))
function step(t: number) {
  let dt = Math.min(0.05, (t - previous) / 1000)
  previous = t
  if (reduce.matches) {
    px = py = vx = vy = 0
    trail.length = 0
  } else if (!hold) {
    // Integrate in short steps so throws stay inside the stage on slow frames.
    const mx = w * 0.29,
      my = Math.max(0, h / 2 - w * 0.21)
    let hit = 0
    while (dt > 0) {
      const d = Math.min(dt, 1 / 120)
      const drag = Math.hypot(vx, vy) > w * 0.6 ? 1.9 : 5.4
      vx -= (px * 16 + vx * drag) * d
      vy -= (py * 16 + vy * drag) * d
      px += vx * d
      py += vy * d
      if (Math.abs(px) > mx) {
        px = clamp(px, mx)
        hit = Math.abs(vx)
        vx *= -0.72
      }
      if (Math.abs(py) > my) {
        py = clamp(py, my)
        hit = Math.max(hit, Math.abs(vy))
        vy *= -0.72
      }
      dt -= d
    }
    if (hit > w * 0.35) {
      contact = t
      const force = Math.min(1, (hit / w) * 0.5)
      bounce(force)
    }
    if (Math.hypot(px, py, vx, vy) < 0.25) px = py = vx = vy = 0
  }
  if (Math.hypot(vx, vy) > w * 0.35) trail.push({ x: px, y: py, time: t })
  while (trail.length && t - trail[0].time > 230) trail.shift()
  mascot.style.transform = 'translate(-50%,-50%) translate(' + px + 'px,' + py + 'px)'
  const squash = Math.max(0, 1 - (t - contact) / 155) * 0.16
  gear.style.scale = img.style.scale = 1 + squash + ' ' + (1 - squash)
}
function paint(t: number) {
  if (!w) return
  step(t)
  game.draw(t)
  const scale = w / 560
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(ink, 0, 0, w, h)
  ctx.save()
  ctx.translate(w / 2, h / 2)
  ctx.scale(scale, scale)
  x += (hoverX - x) * 0.06
  y += (hoverY - y) * 0.06
  // Gravity stretches the large spots before the neck snaps.
  for (const spot of rivulets) {
    const { x, y, r, length, period } = spot
    const p = (phase / period + r) % 1
    const end = y + length * (0.08 + 0.92 * Math.min(1, p / 0.78) ** 2)
    const neck = r * (0.85 - 0.71 * Math.min(1, p / 0.78))
    const fall = Math.max(0, (p - 0.78) / 0.22)
    ctx.fillStyle = '#df0521'
    ctx.globalAlpha = 1 - fall
    ctx.beginPath()
    ctx.moveTo(x - r, y)
    ctx.bezierCurveTo(x - neck, y + r, x - neck, end - r, x - r, end)
    ctx.arc(x, end, r, Math.PI, 0, true)
    ctx.bezierCurveTo(x + neck, end - r, x + neck, y + r, x + r, y)
    ctx.fill()
    if (fall) {
      ctx.beginPath()
      ctx.ellipse(x, end + fall * fall * 154, r, r * (1 + fall), 0, 0, tau)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  for (const point of trail) {
    const life = 1 - (t - point.time) / 230
    ctx.globalAlpha = life * 0.42
    ctx.strokeStyle = accent
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(point.x / scale, point.y / scale, 68 * life + 10, 0, tau)
    ctx.stroke()
  }
  ctx.restore()
  stage.style.setProperty('--tilt', x * 9 + clamp((vx / w) * 11, 27) + 'deg')
  stage.style.setProperty('--float', Math.sin(phase * 1.5) * 5 + 'px')
}
function tick(t: number) {
  frame = 0
  if (!visible || document.hidden) return
  if (!reduce.matches) phase = t / 1000
  paint(t)
  if (!reduce.matches) frame = requestAnimationFrame(tick)
}
function start() {
  if (!frame) frame = requestAnimationFrame(tick)
}
new ResizeObserver(() => {
  w = canvas.clientWidth
  h = canvas.clientHeight
  const d = Math.min(devicePixelRatio, 2)
  canvas.width = w * d
  canvas.height = h * d
  ctx.setTransform(d, 0, 0, d, 0, 0)
  splatter()
  start()
}).observe(stage)
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  start()
}).observe(stage)
document.addEventListener('visibilitychange', start)
reduce.addEventListener('change', start)
stage.onpointermove = (e) => {
  const r = canvas.getBoundingClientRect()
  hoverX = ((e.clientX - r.left) / w) * 2 - 1
  hoverY = ((e.clientY - r.top) / h) * 2 - 1
}
stage.onpointerleave = () => {
  hoverX = 0
  hoverY = 0
}
function react() {
  chop()
  poster.dispatchEvent(new Event('splat'))
}
function launch(dx: number, dy: number) {
  react()
  if (reduce.matches || game.mode >= 9) return
  vx = dx * w
  vy = dy * w
  for (const part of [img, gear]) {
    part.animate([{ scale: '1' }, { scale: '.87' }, { scale: '1.08' }, { scale: '1' }], {
      duration: 390,
    })
  }
}
mascot.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || hold || (reduce.matches && game.mode !== 17)) return
  first = local(e)
  fragment = classic?.grab(first) ?? false
  mascot.setPointerCapture(e.pointerId)
  hold = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false }
  vx = vy = 0
  if (game.mode !== 17) mascot.style.cursor = 'grabbing'
  grab()
}
mascot.onpointermove = (e) => {
  if (!hold || e.pointerId !== hold.id) return
  const dx = e.clientX - hold.x,
    dy = e.clientY - hold.y
  if (!hold.moved && Math.hypot(dx, dy) < 4) return
  hold.moved = true
  if (game.mode >= 9) {
    if (game.mode === 17) game.preview(first, local(e))
    else if (soft && 'stretch' in game) game.stretch(first.x, local(e).y - first.y)
    return
  }
  if (game.mode === 2 || game.mode === 5 || fragment) {
    const at = local(e)
    if (game.mode === 2) classic?.preview(first, at)
    else if (game.mode === 5) classic?.scatter(at)
    else {
      classic?.move(at.x - first.x, at.y - first.y)
      first = at
    }
    return
  }
  const dt = Math.max(0.006, (e.timeStamp - hold.time) / 1000)
  vx = clamp(0.35 * vx + (0.65 * dx) / dt, w * 3)
  vy = clamp(0.35 * vy + (0.65 * dy) / dt, w * 3)
  px = clamp(px + dx, w * 0.29)
  py = clamp(py + dy, Math.max(0, h / 2 - w * 0.21))
  hold.x = e.clientX
  hold.y = e.clientY
  hold.time = e.timeStamp
}
function tap(at?: { x: number; y: number }, from?: { x: number; y: number }) {
  if (game.hit(at, from) !== false) launch(0, 0)
}
mascot.onlostpointercapture =
  mascot.onpointercancel =
  mascot.onpointerup =
    (e) => {
      if (!hold || e.pointerId !== hold.id) return
      const drag = hold.moved
      if (e.type !== 'pointerup' || e.timeStamp - hold.time > 95) vx = vy = 0
      if ('stretch' in game) {
        if (game.mode === 17) {
          if (e.type !== 'pointerup') game.preview()
        } else game.stretch(0, 0)
      }
      classic?.release()
      hold = null
      if (game.mode !== 17) mascot.style.cursor = cursor
      if (e.type !== 'pointerup') return
      if (drag && game.mode === 17) tap(local(e), first)
      else if (drag && game.mode >= 10 && !soft) tap(local(e))
      else if (drag && soft) return
      else if (drag && game.mode === 2) tap(local(e), first)
      else if (drag) react()
      else tap(local(e))
    }
mascot.onclick = (e) => {
  if (!e.detail) tap()
  else if (reduce.matches && game.mode !== 17) tap(local(e))
}
mascot.onkeydown = (e) => {
  const direction = (
    {
      ArrowLeft: [-2.3, 0],
      ArrowRight: [2.3, 0],
      ArrowUp: [0, -2.3],
      ArrowDown: [0, 2.3],
    } as Record<string, number[]>
  )[e.key]
  if (!direction || hold || game.mode >= 9) return
  e.preventDefault()
  if (!e.repeat) launch(direction[0], direction[1])
}
