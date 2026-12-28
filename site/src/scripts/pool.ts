// A chain of damped springs transfers momentum along the surface.
const canvas = document.createElement('canvas')
canvas.id = 'reservoir'
canvas.setAttribute('aria-hidden', 'true')
document.body.append(canvas)
const ctx = canvas.getContext('2d')!
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const bun = new Image()
bun.src = import.meta.env.BASE_URL + 'bun.svg'
const drops: { x: number; y: number; vx: number; vy: number; r: number }[] = []
const n = 180
const offset = new Float32Array(n + 1),
  velocity = new Float32Array(n + 1)
let w = 0,
  h = 0,
  level = 0.18,
  target = 0.18,
  clock = 0,
  next = 0,
  frame = 0,
  last = 0,
  visible = false
function feed(amount: number) {
  target = Math.min(0.77, target + amount)
  if (reduce.matches) {
    level = target
    start()
  }
}
document.querySelector('.poster')?.addEventListener('splat', () => feed(0.062))
// A detached bead contributes in proportion to its cross-section.
document.addEventListener('animationiteration', (e) => {
  if (e.animationName !== 'fall' || !(e.target instanceof SVGEllipseElement)) return
  const r = e.target.rx.baseVal.value
  feed(0.000025 * r * r)
})
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('main button,summary')) feed(0.015)
})
// Returning to the pool after scrolling should reveal the accumulated blood.
function land(x: number, r: number) {
  const i = Math.round((x * n) / w)
  for (let k = Math.max(0, i - 5); k <= Math.min(n, i + 5); k++)
    velocity[k] += r * 22 * Math.exp(-0.24 * (k - i) ** 2)
  if (r > 3) {
    for (let k = 0; k < 6; k++) {
      drops.push({
        x,
        y: surface(i) - 4,
        vx: (Math.random() - 0.5) * 155,
        vy: -45 - Math.random() * 83,
        r: 1 + Math.random() * 1.8,
      })
    }
    feed(0.009)
  }
}
function surface(i: number) {
  return (
    h * (1 - level) +
    offset[i] +
    Math.sin(clock * 1.8 + i * 0.11) * 2.8 +
    Math.sin(i * 0.24 - clock) * 1.6
  )
}
function step(dt: number) {
  clock += dt
  level += (target - level) * (1 - Math.exp(-dt * 1.55))
  if (clock > next) {
    drops.push({
      x: w * (0.05 + 0.9 * Math.random()),
      y: -10,
      vy: 30,
      vx: 0,
      r: 3.4 + Math.random() * 5,
    })
    next = clock + 0.58 + Math.random() * 1.65
  }
  for (let k = drops.length - 1; k >= 0; k--) {
    const p = drops[k]
    p.vy += 510 * dt
    p.y += p.vy * dt
    p.x += p.vx * dt
    if (p.x < 0 || p.x > w) {
      drops.splice(k, 1)
      continue
    }
    if (p.vy > 0 && p.y >= surface(Math.round((p.x * n) / w))) {
      drops.splice(k, 1)
      land(p.x, p.r)
    }
  }
  for (let i = 0; i <= n; i++) {
    const bend = offset[Math.max(0, i - 1)] + offset[Math.min(n, i + 1)] - 2 * offset[i]
    velocity[i] += (bend * 1250 - offset[i] * 46 - velocity[i] * 4.8) * dt
  }
  for (let i = 0; i <= n; i++)
    offset[i] = Math.min(28, Math.max(-28, offset[i] + velocity[i] * dt))
}
function draw() {
  ctx.clearRect(0, 0, w, h)
  const x = w * (0.68 + 0.06 * Math.sin(clock * 0.37))
  const size = Math.min(112, w * 0.19)
  if (bun.naturalWidth) {
    ctx.save()
    ctx.translate(x, surface(Math.round((n * x) / w)))
    ctx.rotate(0.21 + 0.1 * Math.sin(clock * 1.5))
    ctx.drawImage(bun, -size / 2, -size * 0.43, size, size * 0.74)
    ctx.restore()
  }
  ctx.fillStyle = '#e60d2a'
  for (const p of drops) {
    ctx.beginPath()
    ctx.ellipse(p.x, p.y, p.r, p.r * (1 + Math.abs(p.vy) / 250), 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const fill = ctx.createLinearGradient(0, h * (1 - level) - 3, 0, h)
  fill.addColorStop(0, '#ff2440')
  fill.addColorStop(0.15, '#cc021e')
  fill.addColorStop(0.65, '#8a0016')
  fill.addColorStop(1, '#49000f')
  ctx.beginPath()
  for (let i = 0; i <= n; i++) ctx.lineTo((w * i) / n, surface(i))
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = '#ff999c99'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  for (let i = 0; i < n - 1; i++) {
    if (Math.sin(i * 0.43 + clock * 0.7) + Math.cos(i * 0.16 - clock) > 0.94) {
      ctx.beginPath()
      ctx.moveTo((w * i) / n, surface(i) + 3)
      ctx.lineTo((w * (i + 1)) / n, surface(i + 1) + 3)
      ctx.stroke()
    }
  }
}
function tick(t: number) {
  frame = 0
  if (!visible || document.hidden || !w) return
  let dt = Math.min(0.06, (t - last) / 1000)
  last = t
  if (!reduce.matches) {
    while (dt > 0) {
      const d = Math.min(1 / 120, dt)
      step(d)
      dt -= d
    }
    start()
  }
  draw()
}
function start() {
  if (!frame) frame = requestAnimationFrame(tick)
}
canvas.addEventListener('pointerdown', (e) => {
  feed(0.046)
  if (!reduce.matches) land(e.clientX - canvas.getBoundingClientRect().left, 7)
})
new ResizeObserver(() => {
  const d = Math.min(devicePixelRatio, 2)
  w = canvas.clientWidth
  h = canvas.clientHeight
  canvas.width = w * d
  canvas.height = h * d
  ctx.setTransform(d, 0, 0, d, 0, 0)
  start()
}).observe(canvas)
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting
  start()
}).observe(canvas)
bun.onload = start
document.addEventListener('visibilitychange', start)
reduce.addEventListener('change', start)
