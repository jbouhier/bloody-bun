// Repaint a small patch of the uncut material, so a cut through the face also
// splits the expression. The rest of the logo stays in the WASM texture.
export async function gaze(
  button: HTMLButtonElement,
  svg: Document,
  material: Float64Array,
  reduce: MediaQueryList,
) {
  const eyes = svg.getElementById('eyes')!
  const group = eyes.parentElement as unknown as SVGGElement
  const matrix = group.transform.baseVal.consolidate()!.matrix
  const inverse = DOMMatrix.fromMatrix(matrix).inverse()
  eyes.remove()
  svg.getElementById('smile')!.remove()
  const skin = new Image()
  skin.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(new XMLSerializer().serializeToString(svg))
  await skin.decode()
  const left = 137,
    top = 90,
    w = 362,
    h = 148
  const patch = document.createElement('canvas')
  patch.width = w
  patch.height = h
  const c = patch.getContext('2d', { willReadFrequently: true })!
  c.translate(-left, -top)
  c.drawImage(skin, 0, 0, 636, 470)
  const background = c.getImageData(0, 0, w, h)
  c.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const open = 28000,
    closed = 610200
  function write(offset: number, pixels: Uint32Array) {
    for (let y = 0; y < h; y++)
      material.set(pixels.subarray(y * w, (y + 1) * w), offset + (top + y) * 636 + left)
  }
  function snapshot(offset: number) {
    const pixels = new Uint32Array(w * h)
    for (let y = 0; y < h; y++) {
      const start = offset + (top + y) * 636 + left
      pixels.set(material.subarray(start, start + w), y * w)
    }
    return pixels
  }
  const idle = snapshot(open),
    blink = snapshot(closed)
  let target: DOMPoint | undefined
  function track(e: PointerEvent) {
    if (!e.isPrimary || e.pointerType === 'touch' || reduce.matches) return
    const r = button.getBoundingClientRect()
    target = inverse.transformPoint({
      x: ((e.clientX - r.left) * 636) / r.width,
      y: ((e.clientY - r.top) * 470) / r.height,
    })
  }
  function relax() {
    target = undefined
  }
  button.addEventListener('pointerenter', track)
  button.addEventListener('pointermove', track)
  button.addEventListener('pointerleave', relax)
  button.addEventListener('pointercancel', relax)
  window.addEventListener('blur', relax)
  reduce.addEventListener('change', relax)

  const ink = '#101010',
    cream = '#fff4dc'
  let last = 0,
    focus = 0,
    fear = 0
  const gaze = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]
  const shout = new Path2D('M-36 13C-35 -29 -13 -36 0 -36S35 -29 36 13C37 41 -37 41 -36 13Z')
  const teeth = new Path2D('M-23 -17Q0 -45 23 -17Q0 -10 -23 -17')
  const tongue = new Path2D('M-26 19Q-17 4 0 11Q17 4 26 19Q0 35 -26 19')
  function flinch(age: number) {
    const release = Math.max(0, (age - 290) / 180)
    const squeeze = 1 - release * release
    const recoil = Math.exp(-age / 95)
    c.putImageData(background, 0, 0)
    c.save()
    c.translate(10 * recoil * Math.sin(age / 19), -16 * recoil)
    c.strokeStyle = ink
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      c.translate(109 - 11 * squeeze, -63)
      c.lineWidth = 12
      c.beginPath()
      c.moveTo(22, -19 * squeeze)
      c.lineTo(-19, 0)
      c.lineTo(22, 16 * squeeze)
      c.stroke()
      c.restore()
    }
    c.translate(0, -38)
    c.scale(0.8 + 0.2 * squeeze, 0.14 + squeeze * (0.8 + 0.06 * Math.sin(age / 29)))
    c.fillStyle = ink
    c.fill(shout)
    c.fillStyle = cream
    c.fill(teeth)
    c.fillStyle = '#ff6578'
    c.fill(tongue)
    c.restore()
    // A scheduled blink must leave the wince intact.
    const pixels = new Uint32Array(c.getImageData(0, 0, w, h).data.buffer)
    write(open, pixels)
    write(closed, pixels)
  }
  let wincing = false
  return (t: number) => {
    // carve.blood stores the last committed cut time in seconds at index 2.
    const age = material[2] ? t - material[2] * 1000 : Infinity
    const sliced = age >= 0 && age < 470 && !reduce.matches
    if (!target && !focus && !sliced && !wincing) return
    if (t - last < 1000 / 60 - 1 && !reduce.matches) return
    const dt = Math.min(50, Math.max(0, t - last))
    last = t
    const ease = (ms: number) => 1 - Math.exp(-dt / ms)
    focus += ((target ? 1 : 0) - focus) * ease(target ? 65 : 95)
    wincing = sliced
    if (!target && !sliced && (focus < 0.01 || reduce.matches)) {
      focus = fear = 0
      write(open, idle)
      write(closed, blink)
      return
    }
    // Proximity to the face, with a slower recovery after the blade leaves.
    const distance = target ? Math.hypot(Math.max(0, Math.abs(target.x) - 85), target.y + 58) : 500
    const near = Math.max(0, Math.min(1, (265 - distance) / 215))
    const tension = near * near * (3 - 2 * near)
    fear += (tension - fear) * ease(tension > fear ? 95 : 170)
    const quiver = fear * fear * Math.sin(t * 0.049)
    for (const [i, look] of gaze.entries()) {
      const dx = (target?.x ?? 0) - (i ? 109 : -109),
        dy = (target?.y ?? -63) + 63
      const norm = Math.hypot(dx, dy, 55)
      look.x += (dx / norm - look.x) * ease(52)
      look.y += (dy / norm - look.y) * ease(52)
    }
    if (sliced) return flinch(age)
    function paint(shut: boolean) {
      c.putImageData(background, 0, 0)
      c.strokeStyle = ink
      for (const [i, look] of gaze.entries()) {
        const side = i ? 1 : -1
        const x = side * 109 + focus * look.x * 14 + quiver * 1.3
        const y = -63 + focus * look.y * 10 - 4 * fear
        const rx = 15.5 + 6 * fear,
          ry = shut ? 3.4 : 21 + 7 * fear
        c.fillStyle = ink
        c.beginPath()
        c.roundRect(x - rx, y - ry, rx * 2, ry * 2, Math.min(ry, fear * 10))
        c.fill()
        if (!shut) {
          c.fillStyle = cream
          c.beginPath()
          c.arc(
            x + 5 * (1 - focus) + look.x * focus * 9,
            y - 11 * (1 - focus) + look.y * focus * 12,
            5 + 2 * focus,
            0,
            Math.PI * 2,
          )
          c.fill()
        }
        if (fear > 0.03) {
          c.globalAlpha = fear
          c.lineWidth = 6
          c.beginPath()
          c.moveTo(x - side * 14, y - 40 - 7 * fear)
          c.quadraticCurveTo(x, y - 41, x + side * 14, y - 33)
          c.stroke()
          c.globalAlpha = 1
        }
      }
      // A single bead of sweat and a trembling frown at close range.
      if (fear > 0.5) {
        c.save()
        c.translate(166, -86 + 5 * Math.sin(t * 0.005))
        c.scale(2 * fear - 1, 2 * fear - 1)
        c.fillStyle = cream
        c.fill(new Path2D('M0 -17Q-17 9 0 12Q17 9 0 -17'))
        c.restore()
      }
      const half = 34 - 12 * fear,
        lip = -50 + 18 * fear
      c.lineWidth = 10
      c.beginPath()
      c.moveTo(-half, lip)
      c.quadraticCurveTo(quiver * 4, -14 - 41 * fear + quiver * 3, half, lip)
      c.stroke()
      write(shut ? closed : open, new Uint32Array(c.getImageData(0, 0, w, h).data.buffer))
    }
    paint(false)
    paint(true)
  }
}
