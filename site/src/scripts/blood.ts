import '../styles/blood.css'
import './pool'

const range = (low: number, high: number) => low + Math.random() * (high - low)
const reds = ['#920018', '#c7001c', '#e60821', '#ad0017', '#ed1230']
const pigment = () => reds[Math.floor(Math.random() * reds.length)]

type Stream = { path: string; x: number; y: number; r: number; length: number }
const ns = 'http://www.w3.org/2000/svg'
function svg(tag: string, attrs: Record<string, string | number> = {}) {
  const el = document.createElementNS(ns, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  return el
}

// Rasterize once per heading size. Follow the outside edge of the ink,
// including curved bowls, descenders and slanted strokes.
function letters(el: HTMLElement, w: number, h: number): Stream[] {
  const style = getComputedStyle(el)
  const size = parseFloat(style.fontSize)
  const mask = document.createElement('canvas')
  mask.width = w
  mask.height = h
  const c = mask.getContext('2d')!
  c.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
  c.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
  const text = el.textContent!.trim()
  const metrics = c.measureText(text)
  const baseline =
    (parseFloat(style.lineHeight) +
      metrics.fontBoundingBoxAscent -
      metrics.fontBoundingBoxDescent) /
    2
  // Wrapped headings use their actual line widths.
  let line = '',
    y = baseline
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word
    if (line && c.measureText(next).width > w + 2) {
      c.fillText(line, 0, y)
      y += parseFloat(style.lineHeight)
      line = word
    } else line = next
  }
  c.fillText(line, 0, y)
  const data = c.getImageData(0, 0, w, h).data
  const solid = (x: number, y: number) => data[(y * w + x) * 4 + 3] > 110
  const bottom = Array.from({ length: w }, (_, x) => {
    for (let y = h - 1; y >= 0; y--) if (solid(x, y)) return y
    return -1
  })
  const paths: Stream[] = []
  const large = size > 62
  let left = 0,
    index = 0
  while (left < w) {
    if (bottom[left] < 0) {
      left++
      continue
    }
    let right = left
    while (right + 1 < w && bottom[right + 1] >= 0) right++
    const width = right - left + 1
    const from = left
    left = right + 1
    if (width < 4) continue
    index++
    if (!large && index % 4 !== 1) continue
    const reverse = Math.random() < 0.5
    const side = reverse ? right : from,
      dir = reverse ? -1 : 1
    const start = Math.max(0, Math.floor(bottom[side] - size * 0.28))
    const x = side + dir * Math.floor(width * range(0.23, 0.68))
    const r = Math.max(2.2, Math.min(7.4, size * range(0.028, 0.06)))
    const points: string[] = []
    for (let row = start; row < h; row += 2) {
      let edge = side
      while (edge >= from && edge <= right && !solid(edge, row)) edge += dir
      if (edge < from || edge > right) continue
      if ((edge - x) * dir > 0) break
      points.push(edge + ' ' + row)
      if (bottom[edge] <= row + 2) {
        for (let u = edge; (u - x) * dir < 0; u += dir) points.push(u + ' ' + bottom[u])
        break
      }
    }
    points.push(x + ' ' + bottom[x])
    paths.push({
      path: 'M' + points.join('L'),
      x,
      y: bottom[x],
      r,
      length: Math.min(53, size * range(0.12, 0.37)),
    })
  }
  return paths
}

function borders(w: number, h: number, header: boolean): Stream[] {
  const count = header ? Math.ceil(w / 310) + 1 : w > 260 && Math.random() > 0.45 ? 2 : 1
  return Array.from({ length: count }, (_, i) => {
    const x = (w * (i + range(0.18, 0.82))) / count
    const r = header ? range(2, 6.3) : range(2, 4)
    const lip = Math.min(x - 2, range(2, 5) * r)
    const path = `M${x - lip} ${h}q${lip * 0.6} ${-r * 0.4} ${lip} 0`
    return { x, y: h, path, r, length: header ? range(9, 31) : range(5, 15) }
  })
}

function cornerPool(w: number, h: number, right: boolean) {
  const anchor = svg('g', {
    transform: `translate(${right ? w : 0} ${h}) scale(${right ? -1 : 1} 1)`,
  })
  const pool = svg('g', {
    class: 'corner-pool',
    style: `--period:${range(12, 19)}s;--lag:${range(-9, 0)}s`,
  })
  pool.append(
    svg('path', {
      d: 'M0 -5 Q2 0 12 -1 T35 0 Q25 1 20 3 C14 6 11 3 7 6 Q-3 10 0 -5Z',
      fill: pigment(),
    }),
    svg('path', { d: 'M2 1 Q6 -1 12 1 Q6 1 3 3Z', fill: '#ff7480' }),
  )
  anchor.append(pool)
  return anchor
}

function stream({ path, x, y, r, length }: Stream) {
  const period = range(3.4, 9.5)
  const color = pigment()
  const group = svg('g', {
    style: '--lag:' + -range(0.2, 0.85) * period + 's;--period:' + period + 's;color:' + color,
  })
  const run = svg('path', {
    d: path,
    fill: 'none',
    stroke: color,
    'stroke-width': r * range(0.7, 1.4),
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    pathLength: 1,
    class: 'runoff',
  })
  const anchor = svg('g', { transform: 'translate(' + x + ' ' + y + ')' })
  const slant = svg('g', { transform: 'skewX(' + range(-7, 7) + ')' })
  const blob = svg('g', { class: 'glob' })
  // Broad meniscus, thin neck and a weighted drop.
  blob.append(
    svg('path', {
      d: `M${-2 * r} -1
        Q${-0.55 * r} 0 ${-0.55 * r} ${length * 0.42}
        C${-0.5 * r} ${length * 0.72} ${-r} ${length * 0.74} ${-r} ${length}
        a${r} ${r} 0 0 0 ${2 * r} 0
        C${r} ${length * 0.74} ${0.5 * r} ${length * 0.72} ${0.55 * r} ${length * 0.42}
        Q${0.55 * r} 0 ${2 * r} -1Z`,
      fill: color,
    }),
  )
  blob.append(
    svg('ellipse', {
      cx: -r * 0.32,
      cy: length - r * 0.35,
      rx: r * 0.21,
      ry: r * 0.35,
      fill: '#ff7480',
    }),
  )
  const bead = svg('ellipse', {
    cx: 0,
    cy: length,
    rx: r,
    ry: r * 1.25,
    class: 'bead',
    fill: color,
  })
  const pool = svg('path', {
    d: `M${-r * 3} -1
        Q${-r} ${-r * 0.7} 0 -2
        T${r * 3} -1
        Q${r * 0.8} 1 0 ${r}
        Q${-r * 0.8} 1 ${-r * 3} -1Z`,
    class: 'meniscus',
    fill: color,
  })
  slant.append(blob, bead)
  anchor.append(pool, slant)
  group.append(run, anchor)
  return group
}

// Lobed puddle with satellite drops. Keep the spray outside the text.
function splash(x: number, y: number, scale: number, angle: number) {
  const base = svg('g', {
    transform: 'translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + scale + ')',
  })
  const stain = svg('g', {
    class: 'stain',
    fill: pigment(),
    style: 'animation-delay:-' + range(0, 6) + 's',
  })
  const radius = range(4, 11)
  stain.append(svg('ellipse', { rx: radius * 1.5, ry: radius }))
  const lobes = range(4, 12)
  for (let i = 0; i < lobes; i++) {
    const reach = range(12, 43),
      tip = range(0.65, 3),
      a = range(-184, 7)
    stain.append(
      svg('path', {
        transform: 'rotate(' + a + ')',
        d: `M0 -6 Q8 -1 ${reach} ${-tip}a${tip} ${tip} 0 0 1 0 ${2 * tip} Q9 1 0 6Z`,
      }),
    )
  }
  const density = range(12, 52)
  for (let i = 0; i < density; i++) {
    const a = range(-200, 26)
    const d = range(10, 64),
      r = 0.6 + Math.random() ** 3 * 3
    stain.append(
      svg('ellipse', {
        transform: 'rotate(' + a + ')',
        cx: d,
        rx: r * range(1, 2.7),
        ry: r,
        opacity: range(0.42, 1),
      }),
    )
  }
  base.append(stain)
  return base
}

// Short-lived overflow on the front face. Adjacent threads share a lip,
// but detach at different times. The SVG stays transparent to input.
function overflow(layer: SVGElement, w: number, h: number, small: boolean) {
  const old = layer.querySelector('.overflow')
  const group = svg('g', { class: 'overflow' })
  old?.remove()
  layer.append(group)
  const center = w * range(0.12, 0.88)
  const width = Math.min(w * 0.2, range(21, 94))
  const ink = pigment()
  group.append(
    svg('path', {
      d: `M${center - width} 0 q${width} -8 ${width * 2} 0 q${-width} 13 ${-width * 2} 0Z`,
      fill: ink,
    }),
  )
  const count = small ? 1 : Math.floor(range(2, 6))
  for (let i = 0; i < count; i++) {
    const x = center + width * ((i / count) * 1.4 - 0.6)
    const length = Math.min(h * (small ? 0.54 : 0.88), range(25, 124))
    const r = Math.min(length * 0.23, range(2, 7.4))
    const thread = stream({ path: 'M' + center + ' 0H' + x, x, y: 1, r, length })
    thread.style.setProperty('--lag', '0s')
    thread.style.setProperty('--period', range(2.2, 4.6) + 's')
    group.append(thread)
  }
  group.animate(
    [
      { opacity: 0 },
      { opacity: 0.95, offset: 0.08 },
      { opacity: 0.9, offset: 0.65 },
      { opacity: 0 },
    ],
    { duration: 4600 },
  ).onfinish = () => group.remove()
}

function mount(el: HTMLElement) {
  const title = el.matches('h1,h2')
  const header = el.matches('header')
  const small = el.matches('#watch')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const front = () => {
    if (
      !title &&
      !header &&
      !el.matches('.chart,.results') &&
      !reduced.matches &&
      !el.matches('.studio:focus-within') &&
      el.classList.contains('in-view')
    ) {
      overflow(layer, el.clientWidth, el.clientHeight, small)
    }
  }
  const layer = svg('svg', { class: 'blood-flow', 'aria-hidden': 'true' })
  el.classList.add('bleeds')
  el.append(layer)
  const resize = new ResizeObserver(() => {
    const w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h) return
    const paths = title ? letters(el, w, h) : borders(w, h, header)
    layer.replaceChildren(...paths.map(stream))
    if (title && !el.closest('.hero')) {
      if (Math.random() < 0.72 || el.matches('h1')) {
        layer.prepend(splash(-6, 2, range(0.38, 0.78), range(-62, -18)))
      } else layer.prepend(splash(w - 5, 0, range(0.35, 0.6), range(5, 40)))
    } else if (!title && !el.matches('header,#watch')) {
      const right = Math.random() < 0.5
      const bottom = Math.random() < 0.36
      layer.append(cornerPool(w, h, !right))
      layer.append(
        splash(
          right ? w + 2 : -2,
          bottom ? h : 0,
          range(0.32, 0.78),
          bottom ? (right ? 121 : 235) : right ? 47 : -47,
        ),
      )
    }
  })
  resize.observe(el)
  function spill() {
    if (reduced.matches) return
    // Keep the neck and the detached bead on the same clock.
    for (const group of layer.children) {
      const t = range(80, 930),
        speed = range(1.3, 2.8)
      for (const anim of group.getAnimations({ subtree: true })) {
        anim.currentTime = Number(anim.effect?.getTiming().delay || 0) + t
        anim.playbackRate = speed
      }
    }
    if (Math.random() < 0.68) front()
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      for (const anim of layer.getAnimations({ subtree: true })) anim.playbackRate = 1
    }, 2300)
  }
  let timer: number
  el.addEventListener('bloodspill', spill)
  if (!title && !header) {
    el.addEventListener('animationiteration', (e) => {
      if (
        e.animationName === 'spread' &&
        !(e.target as Element).closest('.overflow') &&
        !layer.querySelector('.overflow') &&
        Math.random() < 0.29
      )
        front()
    })
  }
  el.addEventListener('click', spill)
  if (el.closest('.hero')) document.querySelector('.poster')!.addEventListener('splat', spill)
}

document.fonts.ready.then(() => {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.classList.toggle('in-view', entry.isIntersecting)
  })
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button,summary') : null
    if (!button) return
    if (button.matches('#mascot')) return
    const scope = button.closest('#playground,section,main')
    scope?.querySelectorAll('.bleeds').forEach((el) => {
      el.dispatchEvent(new Event('bloodspill'))
    })
  })
  for (const el of document.querySelectorAll<HTMLElement>(
    'header,h1,h2,#watch,.snippet,.studio,#race .track,.results,.chart',
  )) {
    mount(el)
    observer.observe(el)
  }
})
