// Coordinates match the mascot SVG, with its left edge at x = 0.
type Point = { x: number; y: number }
type Piece = {
  polygon: Point[]
  x: number
  y: number
  vx: number
  vy: number
  dx: number
  dy: number
}
const hints = ['Chop me!', 'Slice me!', 'Pop me!', 'Shave me!', 'Poke me!', 'Finish me!']
const dark = '#1c0e0c',
  bone = '#fff1d9',
  pink = '#ff858b',
  red = '#fa1229'
const origin = { x: 318, y: 215 }
const full = (): Piece => ({
  polygon: [
    { x: 0, y: 0 },
    { x: 636, y: 0 },
    { x: 636, y: 470 },
    { x: 0, y: 470 },
  ],
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  dx: 0,
  dy: 0,
})
function path(points: Point[]) {
  const p = new Path2D()
  for (const v of points) p.lineTo(v.x, v.y)
  p.closePath()
  return p
}
// Clip both sides of the blade in the moving piece's local coordinates.
function split(piece: Piece, a: Point, b: Point, gap: number) {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const nx = (a.y - b.y) / l,
    ny = (b.x - a.x) / l
  const distance = (v: Point) => nx * (v.x + piece.x - a.x) + ny * (v.y + piece.y - a.y)
  const sides = [-1, 1].map((sign) => {
    const polygon: Point[] = []
    piece.polygon.forEach((v, i, points) => {
      const u = points[(i + 1) % points.length],
        d = distance(v),
        e = distance(u)
      if (sign * d >= 0) polygon.push(v)
      if (d * e < 0)
        polygon.push({
          x: v.x + ((u.x - v.x) * d) / (d - e),
          y: v.y + ((u.y - v.y) * d) / (d - e),
        })
    })
    return {
      ...piece,
      polygon,
      dx: piece.dx + sign * nx * gap,
      dy: piece.dy + sign * ny * gap,
      vx: sign * nx * gap * 15,
      vy: sign * ny * gap * 15,
    }
  })
  return sides.some((s) => s.polygon.length < 3) ? [piece] : sides
}
export function chops(
  button: HTMLButtonElement,
  img: HTMLImageElement,
  reduce: MediaQueryList,
  wake: () => void,
) {
  const mode = Number(img.src.match(/buns\/(\d)\.svg/)?.[1] || 1)
  const hint = hints[mode - 1]
  button.closest('.orbit')!.querySelector('.hint span')!.textContent = hint
  const gesture = mode === 2 ? 'Drag to slice' : mode === 5 ? 'Drag to scatter' : 'Drag to throw'
  button.title = gesture
  button.setAttribute(
    'aria-label',
    hint + ' ' + gesture + '. Enter to interact, arrow keys to launch.',
  )
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = 1036
  canvas.height = 870
  canvas.style.cssText =
    'position:absolute;width:162.893%;height:185.106%;left:-31.447%;top:-42.553%'
  img.after(canvas)
  const c = canvas.getContext('2d')!
  c.translate(200, 200)
  c.lineJoin = c.lineCap = 'round'
  let hits = 0,
    last = 0,
    previous = 0,
    burst = 0,
    resetTimer = 0
  let pieces = [full()],
    held: Piece | undefined
  let slash: Point[] = []
  const dots: {
    x: number
    y: number
    color: string
    angle: number
    r: number
    vx: number
    vy: number
  }[] = []
  const drops: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = []
  const source = document.createElement('canvas')
  function raster() {
    if (source.width === 636) return
    source.width = 636
    source.height = 470
    const s = source.getContext('2d')!
    s.drawImage(img, 0, 0, 636, 470)
  }
  function sample() {
    if (dots.length) return
    raster()
    const pixels = source.getContext('2d')!.getImageData(0, 0, 636, 470).data
    for (let y = 3; y < 470; y += 7)
      for (let x = 3; x < 636; x += 7) {
        const i = (y * 636 + x) * 4
        if (pixels[i + 3] < 100) continue
        dots.push({
          x,
          y,
          color: 'rgb(' + pixels[i] + ',' + pixels[i + 1] + ',' + pixels[i + 2] + ')',
          angle: Math.random() * 6.28,
          r: 100 + Math.random() * 340,
          vx: 0,
          vy: 0,
        })
      }
  }
  function circle(x: number, y: number, r: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  function line(d: string, width: number, color: string) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(new Path2D(d))
  }
  function drawPieces(dt: number) {
    raster()
    for (const p of pieces) {
      if (p !== held) {
        for (let t = dt; t > 0; t -= 0.01) {
          const d = Math.min(0.01, t)
          p.vx += ((p.dx - p.x) * 220 - p.vx * 18) * d
          p.vy += ((p.dy - p.y) * 220 - p.vy * 18) * d
          p.x += p.vx * d
          p.y += p.vy * d
        }
        if (reduce.matches) {
          p.x = p.dx
          p.y = p.dy
        }
      }
      c.save()
      c.translate(p.x, p.y)
      const edge = path(p.polygon)
      c.clip(edge)
      c.drawImage(source, 0, 0)
      if (pieces.length > 1) {
        c.globalCompositeOperation = 'source-atop'
        c.strokeStyle = pink
        c.lineWidth = 24
        c.stroke(edge)
        c.strokeStyle = dark
        c.lineWidth = 12
        c.stroke(edge)
      }
      c.restore()
    }
    if (mode === 1 && hits > 0 && hits < 3) {
      const cut = 'M301 62L327 113L311 120L323 ' + (hits === 1 ? 154 : 262)
      line(cut, 22, dark)
      line(cut, 9, '#95001b')
      circle(318, hits === 1 ? 145 : 250, 9, red)
      circle(318, 138, 19, dark)
    }
  }
  function zombie() {
    if (hits < 5) c.drawImage(img, 0, 0, 636, 470)
    if (hits >= 2 && hits < 5) {
      c.globalCompositeOperation = 'destination-out'
      for (const [x, y] of [
        [86, 168],
        [111, 130],
        [60, 213],
      ])
        circle(x, y, 46, dark)
      c.globalCompositeOperation = 'source-over'
    }
    if (hits >= 5) {
      const skull = new Path2D(
        'M191 304C35 290 71 33 318 45C565 33 601 290 445 304L431 376Q318 410 205 376Z',
      )
      c.fillStyle = bone
      c.fill(skull)
      c.strokeStyle = dark
      c.lineWidth = 15
      c.stroke(skull)
      for (const x of [223, 413]) circle(x, 198, 58, dark)
      line('M304 287L318 260L332 287M257 346V381M318 349V389M379 346V381', 17, dark)
      return
    }
    line('M180 203L314 264', 12, dark)
    for (let i = 0; i < 4; i++)
      line('M' + (205 + i * 30) + ' ' + (190 + i * 14) + 'l-21 43', 10, bone)
    if (hits >= 3) {
      circle(393, 119, 46, dark)
      circle(400, 135, 28, bone)
      circle(406, 144, 11, dark)
    }
    if (hits >= 4) {
      const brain = new Path2D('M330 72C326 25 356 4 390 12C415 -16 470 2 473 27Q537 33 514 104Z')
      c.fillStyle = pink
      c.fill(brain)
      c.lineWidth = 12
      c.strokeStyle = dark
      c.stroke(brain)
      line('M390 12q-15 30 12 35M473 27q-32 0-33 36M364 78q2-23 20-20', 9, '#a9001c')
    }
  }
  function particles(t: number, dt: number) {
    sample()
    const progress = reduce.matches ? 0.2 : Math.max(0, Math.min(1, (t - burst) / 1500))
    const spread = burst ? Math.sin(Math.PI * progress) ** 0.7 : 0
    const decay = Math.exp(-dt * 3.5)
    for (const p of dots) {
      p.vx *= decay
      p.vy *= decay
      const angle = p.angle + progress * 2.7
      const x = p.x + p.vx + Math.cos(angle) * p.r * spread
      const y = p.y + p.vy + Math.sin(angle) * p.r * spread
      circle(
        x,
        y,
        mode === 5 ? 3.2 + Math.sin(t * 0.005 + p.angle) * 0.5 : 4,
        spread > 0.23 ? (p.r > 270 ? red : '#ae001d') : p.color,
      )
    }
  }
  function scatter(at: Point) {
    for (const p of dots) {
      const x = p.x - at.x,
        y = p.y - at.y,
        d = Math.hypot(x, y) || 1
      if (d > 115) continue
      const force = ((115 - d) * (1.4 + Math.random() * 2)) / d
      p.vx = x * force
      p.vy = y * force
    }
    if (reduce.matches) {
      clearTimeout(resetTimer)
      resetTimer = window.setTimeout(reset, 1400)
    }
    wake()
  }
  function reset() {
    if (mode === 5) for (const dot of dots) dot.vx = dot.vy = 0
    hits = burst = 0
    pieces = [full()]
    slash = []
    held = undefined
    drops.length = 0
    wake()
  }
  function draw(t: number) {
    if (!img.complete || !img.naturalWidth) return
    const dt = Math.max(0, Math.min(0.06, (t - previous) / 1000))
    previous = t
    const active = hits > 0 || mode === 5 || slash.length > 0
    if (!active && img.style.opacity !== '0') return
    c.clearRect(-200, -200, 1036, 870)
    img.style.opacity = active ? '0' : '1'
    if (!active) return
    if (mode === 5 || burst) particles(t, dt)
    else if (mode === 6 && hits) zombie()
    else if (mode === 3) {
      const k = 1 + hits * 0.074
      c.save()
      c.translate(318, 215)
      c.scale(k, k)
      c.drawImage(img, -318, -215, 636, 470)
      c.restore()
    } else drawPieces(dt)
    if (slash.length && t - last < 190) {
      const [a, b] = slash
      const d = 'M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y
      line(d, 14, red)
      line(d, 6, bone)
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i]
      p.life -= dt
      if (p.life <= 0) {
        drops.splice(i, 1)
        continue
      }
      p.vy += 1100 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      circle(p.x, p.y, p.r * Math.min(1, p.life * 4), red)
    }
  }
  function hit(at = origin, from?: Point) {
    if (burst || (mode === 4 && hits >= 6)) return
    hits++
    const now = performance.now()
    const count = now - last < 380 ? 62 : 35
    last = now
    if (mode === 1 && hits >= 3 && hits <= 6) {
      const vertical = hits % 2 === 1
      pieces = pieces.flatMap((p) => {
        const xs = p.polygon.map((v) => v.x),
          ys = p.polygon.map((v) => v.y)
        const x = (Math.min(...xs) + Math.max(...xs)) / 2 + p.x,
          y = (Math.min(...ys) + Math.max(...ys)) / 2 + p.y
        return split(
          p,
          { x, y },
          { x: x + Number(!vertical), y: y + Number(vertical) },
          hits === 3 ? 42 : 16,
        )
      })
    } else if (mode === 2) {
      const angle = hits * 1.17
      const v = { x: 360 * Math.cos(angle), y: 360 * Math.sin(angle) }
      const a = from ?? { x: at.x - v.x, y: at.y - v.y },
        b = from ? at : { x: at.x + v.x, y: at.y + v.y }
      slash = [a, b]
      pieces = pieces.flatMap((p) => split(p, a, b, 21))
    } else if (mode === 4 && hits <= 6) {
      const y = 436 - hits * 61
      const top = pieces.shift()!
      pieces.unshift(...split(top, { x: 0, y: y + top.y }, { x: 636, y: y + top.y }, 0))
      pieces.forEach((p, i) => {
        p.dy = i * 29 - hits * 14
        p.dx = i ? (i % 2 ? 24 : -24) : 0
        p.vy = i === 1 ? 520 : -180
      })
    } else if (mode === 5) scatter(at)
    if (
      (mode === 1 && hits === 7) ||
      (mode === 2 && hits === 8) ||
      (mode === 3 && hits === 5) ||
      (mode === 6 && hits === 6)
    ) {
      burst = now
    }
    if (!reduce.matches) {
      for (let i = 0; i < count; i++)
        drops.push({
          x: at.x,
          y: at.y,
          vx: Math.random() * 1100 - 550,
          vy: Math.random() * 950 - 780,
          r: 2 + Math.random() * 10,
          life: 0.45 + Math.random() * 0.55,
        })
      if (drops.length > 300) drops.splice(0, drops.length - 300)
    }
    clearTimeout(resetTimer)
    if (mode === 4 && hits === 6) {
      resetTimer = window.setTimeout(() => {
        for (const p of pieces) p.dx = p.dy = 0
        resetTimer = window.setTimeout(reset, 480)
      }, 900)
    } else resetTimer = window.setTimeout(reset, burst ? 1500 : mode === 5 ? 1400 : 6500)
    wake()
  }
  img.addEventListener('load', wake)
  return {
    mode,
    draw,
    hit,
    scatter,
    grab(at: Point) {
      held =
        mode === 1 && pieces.length > 1
          ? pieces.find((p) =>
              c.isPointInPath(path(p.polygon), at.x - p.x + 200, at.y - p.y + 200),
            )
          : undefined
      return !!held
    },
    move(dx: number, dy: number) {
      if (!held) return
      held.x += dx
      held.y += dy
      held.vx = dx * 30
      held.vy = dy * 30
    },
    release() {
      held = undefined
      slash = []
      wake()
    },
    preview(a: Point, b: Point) {
      slash = [a, b]
      last = performance.now()
      wake()
    },
  }
}
