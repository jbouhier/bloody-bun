const cream = '#f7ecd9',
  red = '#ff3347',
  gray = '#95918b',
  tau = Math.PI * 2
let seed = 175,
  random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function context(c) {
  let g = c.getContext('2d')
  g.scale(2, 2)
  return g
}
function point(g, x, y, r, col) {
  g.fillStyle = col
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  g.fill()
}
function line(g, x, y, u, v, w, col) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(u, v)
  g.lineWidth = w
  g.strokeStyle = col
  g.stroke()
}
function label(g, t, x, y, col, size = 15) {
  g.fillStyle = col
  g.textAlign = 'center'
  g.font = size + 'px "Space Mono",monospace'
  g.fillText(t, x, y)
}
function sky(g) {
  for (let i = 0; i < 135; i++) {
    let x = random() * 720,
      y = random() * 344
    point(g, x, y, random() * 1.1, i % 4 ? gray : red)
    if (i % 17 === 0) {
      line(g, x - 4, y, x + 4, y, 1, cream)
      line(g, x, y - 4, x, y + 4, 1, cream)
    }
  }
}
export function orbitChart(canvas) {
  const bg = document.createElement('canvas')
  bg.width = 1440
  bg.height = 710
  let p = context(bg)
  sky(p)
  p.clearRect(40, 120, 136, 115)
  p.clearRect(540, 120, 150, 115)
  for (let r of [106, 139]) {
    p.beginPath()
    p.arc(360, 177, r, 0, tau)
    p.strokeStyle = '#615854'
    p.lineWidth = 1
    p.stroke()
  }
  for (let i = 0; i < 120; i++) {
    let a = (i * tau) / 120
    line(
      p,
      360 + 145 * Math.sin(a),
      177 - 145 * Math.cos(a),
      360 + (i % 5 ? 148 : 154) * Math.sin(a),
      177 - (i % 5 ? 148 : 154) * Math.cos(a),
      1,
      i % 5 ? '#524947' : cream,
    )
  }
  for (let j = -75; j < 75; j += 2.6)
    for (let i = -75; i < 75; i += 2.6) {
      let z = Math.sqrt(75 * 75 - i * i - j * j)
      if (!Number.isFinite(z)) continue
      let f =
        0.45 +
        Math.sin(j * 0.19 + i * 0.04 + z * 0.08 + Math.sin(i * 0.06)) * 0.14 +
        random() * 0.4 -
        (i + j) * 0.006
      point(p, 360 + i, 177 + j, Math.max(0.16, Math.min(1.58, f * 1.45)), cream)
    }
  const g = context(canvas)
  return (outer, inner) => {
    g.clearRect(0, 0, 720, 355)
    g.drawImage(bg, 0, 0, 720, 355)
    for (let i of [0, 1]) {
      let r = i ? 106 : 139,
        c = i ? cream : red,
        h = i ? inner : outer,
        angle = h * tau - Math.PI / 2
      g.beginPath()
      g.arc(360, 177, r, -Math.PI / 2, angle)
      g.lineWidth = 2
      g.strokeStyle = c
      g.stroke()
      let x = 360 + r * Math.cos(angle),
        y = 177 + r * Math.sin(angle)
      point(g, x, y, 10, '#101010')
      point(g, x, y, 7, c)
      g.save()
      g.translate(x, y)
      g.rotate(angle)
      for (let side of [-1, 1]) {
        g.fillStyle = c
        g.fillRect(side * 16 - 5, -3, 10, 6)
      }
      g.restore()
    }
  }
}

export function exhibits() {
  const $ = (s) => document.querySelector(s)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const tree = $('#tree'),
    pin = $('#pin'),
    prune = $('#prune'),
    q = context(tree),
    base = tree.cloneNode(),
    b = context(base)
  sky(b)
  for (let k = 0; k < 8500; k++) {
    let x = random() * 720,
      y = 300 + random() * 60,
      d = Math.hypot((x - 360) / 320, (y - 365) / 65)
    if (d < 1) point(b, x, y, random() * (0.2 + 1.4 * d), k % 12 ? cream : red)
  }
  function branch(g, x, y, l, a, w, n) {
    const u = x + l * Math.cos(a),
      v = y + l * Math.sin(a)
    line(g, x, y, u, v, w, cream)
    if (n > 0)
      for (let d of [-1, 1])
        branch(
          g,
          u,
          v,
          l * (0.59 + 0.18 * random()),
          a + d * (0.25 + 0.55 * random()),
          w * 0.66,
          n - 1,
        )
    else
      for (let i = 0; i < 24; i++)
        point(
          g,
          u + random() * 28 - 14,
          v + random() * 21 - 10,
          random() * 1.5,
          random() > 0.18 ? cream : red,
        )
  }
  branch(b, 360, 319, 73, -Math.PI / 2, 10, 6)
  let pinned = false,
    removed = false,
    loop = 0
  function node(x, y, n, c) {
    q.fillStyle = '#101010'
    q.strokeStyle = c
    q.lineWidth = 1.5
    q.beginPath()
    q.roundRect(x - 66, y - 19, 132, 38, 19)
    q.fill()
    q.stroke()
    label(q, n, x, y + 6, c, 18)
  }
  function treeDraw(u) {
    q.clearRect(0, 0, 720, 365)
    q.drawImage(base, 0, 0, 720, 355)
    const h = removed ? u : 0
    if (pinned) {
      q.setLineDash([4, 5])
      line(q, 360, 296, 548, 72, 2, red)
      q.setLineDash([])
    }
    if (!removed) {
      line(q, 360, 296, 173, 165, 2, red)
      line(q, 173, 165, 548, 72, 2, red)
    }
    node(360, 296, 'app', cream)
    for (let i of [0, 1]) {
      let f = i && pinned ? 0 : h
      q.save()
      q.translate((i ? 548 : 173) + (i ? 1 : -1) * f * 45, (i ? 72 : 165) + 320 * f * f - 45 * f)
      q.rotate(f * (i ? 1 : -1))
      q.globalAlpha = 1 - f * f
      node(0, 0, i ? 'is-number' : 'is-odd', red)
      q.restore()
    }
  }
  function update() {
    cancelAnimationFrame(loop)
    let t = performance.now()
    pin.textContent = pinned ? '✓ Pinned is-number' : '+ Pin is-number'
    pin.setAttribute('aria-pressed', pinned)
    prune.textContent = removed ? '+ Restore is-odd' : '− Remove is-odd'
    $('#log').textContent =
      '$ bbun ' +
      (removed ? 'remove is-odd' : 'add is-odd@3.0.1') +
      '   ·   ' +
      (removed ? (pinned ? 'is-number stays' : 'Both packages removed') : '2 packages')
    function paint(now) {
      let u = reduce.matches ? 1 : Math.min(1, (now - t) / 730)
      treeDraw(u)
      if (removed && u < 1) loop = requestAnimationFrame(paint)
    }
    paint(t)
  }
  pin.onclick = () => {
    pinned = !pinned
    removed = false
    update()
    $('#log').textContent = pinned
      ? '$ bbun add is-number@6.0.0'
      : 'is-number is now transitive only'
  }
  prune.onclick = () => {
    removed = !removed
    update()
  }
  update()
  document.fonts.ready.then(() => treeDraw(1))
  // Each scene has its own clock so switching inputs cancels only its own replay.
  function replay(canvas, paint) {
    const c = context(canvas)
    let frame
    return (ms) => {
      cancelAnimationFrame(frame)
      const start = performance.now()
      function tick(now) {
        const u = !ms || reduce.matches ? 1 : Math.min(1, Math.max(0, (now - start) / ms))
        c.clearRect(0, 0, 720, canvas.height / 2)
        seed = 198
        sky(c)
        paint(c, u)
        if (u < 1) frame = requestAnimationFrame(tick)
      }
      tick(start)
    }
  }
  // A schematic of equal-duration requests to a single keep-alive origin.
  const limit = $('#limit')
  let sending = false
  const pool = replay($('#pool'), (c, u) => {
    const count = Number(limit.value),
      batches = 6 / count
    const time = sending ? u * batches : 0,
      complete = Math.floor(time) * count
    const pending = Math.max(0, 6 - complete - count)
    for (let j = 0; j < count; j++) {
      const y = 145 + (j - (count - 1) / 2) * 70
      for (let side of [-1, 1]) {
        line(c, 195, y + side * 13, 544, y + side * 13, 1, gray)
        for (let k = 0; k < 30; k++) point(c, 200 + 11.5 * k, y + side * 13, 1.6, cream)
      }
      for (let x of [184, 553]) {
        c.beginPath()
        c.ellipse(x, y, 12, 23, 0, 0, tau)
        c.strokeStyle = cream
        c.stroke()
      }
      if (complete < 6) {
        const x = 184 + (time % 1) * 369
        for (let k = 0; k < 12; k++) point(c, x - k * 3, y, 6 - k * 0.48, red)
        point(c, x, y, 9, red)
      }
    }
    for (let j = 0; j < 6; j++) {
      const x = j < complete ? 638 : 84,
        y = 77 + 27 * j
      const active = j >= complete && j < complete + count
      point(c, x, y, 8, active ? red : j < complete ? cream : gray)
      label(c, String(j + 1), x + 22, y + 6, cream, 16)
    }
    label(c, 'QUEUE', 90, 40, cream, 19)
    label(c, 'DONE', 643, 40, cream, 19)
    const state = $('#pool-state')
    const text = !sending
      ? '6 requests · ' + count + ' sockets · ' + batches + ' batches'
      : complete === 6
        ? '6 completed · ' + count + ' connections · ' + (6 - count) + ' reuses'
        : pending + ' waiting · ' + count + ' in flight · ' + complete + ' completed'
    if (state.textContent !== text) state.textContent = text
  })
  limit.onchange = () => {
    sending = false
    pool(0)
  }
  $('#send').onclick = () => {
    sending = true
    pool(5400 / Number(limit.value))
  }
  pool(0)
  const deadline = $('#deadline')
  let running = false
  const timer = replay($('#clock'), (c, u) => {
    const ms = Number(deadline.value),
      pass = ms >= 3200
    const elapsed = running ? u * Math.min(3200, ms) : 0
    const x = (t) => 46 + (t / 6000) * 628
    const y = (t) => 183 - 100 * Math.sin((t / 6400) * Math.PI)
    for (let t = 0; t <= 6000; t += 40)
      point(c, x(t), y(t), t < elapsed ? 2.5 : 1.2, t < elapsed ? red : gray)
    for (let j = 0; j < 3600; j++) {
      const a = random() * tau,
        r = Math.sqrt(random()) * 48
      const dx = Math.cos(a) * r,
        dy = Math.sin(a) * r
      point(c, x(3200) + dx, y(3200) + dy, Math.max(0.2, 1.3 - (dx + dy) * 0.016), cream)
    }
    for (let t = 0; t <= 6000; t += 1000) {
      line(c, x(t), 209, x(t), 215, 1, gray)
      label(c, t / 1000 + 's', x(t), 238, gray, 16)
    }
    line(c, x(ms), 22, x(ms), 204, 2, red)
    point(c, x(ms), 22, 5, red)
    const px = x(elapsed),
      py = y(elapsed)
    c.save()
    c.translate(px, py)
    c.rotate(-0.46 * Math.cos((elapsed * Math.PI) / 6400))
    c.fillStyle = red
    c.beginPath()
    c.moveTo(21, 0)
    c.lineTo(-14, -11)
    c.lineTo(-9, 0)
    c.lineTo(-14, 11)
    c.fill()
    point(c, 2, 0, 4, '#101010')
    c.restore()
    const text =
      'bbun test --timeout ' +
      ms +
      ' · ' +
      (!running
        ? pass
          ? 'Within budget'
          : 'Over budget'
        : u < 1
          ? 'Running…'
          : pass
            ? 'Passed in 3,200 ms'
            : 'Timed out at ' + ms + ' ms')
    if ($('#result').textContent !== text) $('#result').textContent = text
  })
  deadline.oninput = () => {
    running = false
    $('#budget').textContent = deadline.value + ' ms'
    timer(0)
  }
  $('#test').onclick = () => {
    running = true
    timer(Math.min(3200, Number(deadline.value)))
  }
  deadline.oninput()
  const raw = $('#raw'),
    link = $('#try'),
    letters = $('#letters')
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' }
  function escapeText() {
    const text = raw.value
    letters.replaceChildren()
    $('#encoded').textContent = text.replace(/[&<>"']/g, (c) => entities[c])
    link.hash = new URLSearchParams({
      lang: 'js',
      source: 'console.log(Bun.escapeHTML(' + JSON.stringify(text) + '))',
    }).toString()
    function show(el) {
      for (const b of letters.querySelectorAll('button'))
        b.setAttribute('aria-pressed', String(b === el))
      $('#before').textContent = el?.textContent || '–'
      $('#after').textContent = el ? entities[el.textContent] : '–'
      if (el && !reduce.matches)
        $('#escape circle').animate(
          [{ transform: 'translateX(0px)' }, { transform: 'translateX(218px)' }],
          { duration: 650, easing: 'ease-out', fill: 'forwards' },
        )
    }
    for (const ch of text) {
      const item = document.createElement(entities[ch] ? 'button' : 'span')
      item.textContent = ch
      if (entities[ch]) item.onclick = () => show(item)
      letters.append(item)
    }
    show(letters.querySelector('button'))
  }
  raw.oninput = escapeText
  escapeText()
}
