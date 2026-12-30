const cream = '#fff1d8',
  ink = '#101010',
  red = '#ff3347'

const toe = { x: 4, y: 44 }
const grip = 'M30 12L55 4Q61 2 62 8Q63 12 58 13L31 19Z'
const blade = 'M4 44L2 18Q2 16 4 16L36 9L39 31Q25 39 4 44Z'
const stain = 'M4 44L3 34L8 37L10 31L13 35L17 26L18 33L23 32L25 29L26 31L37 25L39 31Q25 39 4 44Z'

export function butcher(button: HTMLButtonElement, reduce: MediaQueryList) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 192
  const c = canvas.getContext('2d')!
  c.scale(4, 4)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  function fill(path: string, color: string) {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }
  function line(path: string, color: string, width: number) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(new Path2D(path))
  }
  function dot(x: number, y: number, r: number, color: string) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }

  line(grip, ink, 4)
  line(grip, cream, 2)
  fill(grip, ink)
  dot(45, 11.8, 1.2, cream)
  dot(56, 8.7, 1.6, red)
  line(blade, ink, 4)
  line(blade, cream, 2.1)
  fill(blade, cream)
  c.save()
  c.clip(new Path2D(blade))
  // A staggered ink screen shades the heel and spine.
  for (let row = 0; row < 23; row++)
    for (let col = 0; col < 23; col++) {
      const x = col * 2 + (row % 2),
        y = row * 2
      const shade = Math.min(1, Math.max(0.06, (x * 0.55 + y - 29) / 16))
      dot(x, y, shade * 0.98, ink)
    }

  fill(stain, red)
  c.restore()
  line(blade, ink, 1.4)
  dot(8, 21, 3.1, ink)
  dot(8, 21, 1.55, red)
  line('M29 15L31 26M32 14L33 19', ink, 1)
  dot(8, 31, 1, red)
  canvas.id = 'cleaver'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText =
    'position:fixed;top:0;left:0;width:64px;height:auto;pointer-events:none;z-index:9999'
  canvas.style.transformOrigin = toe.x + 'px ' + toe.y + 'px'
  canvas.hidden = true
  document.body.append(canvas)
  let swing: Animation | undefined
  function hide() {
    swing?.cancel()
    canvas.hidden = true
    button.style.cursor = 'crosshair'
  }
  function move(e: PointerEvent) {
    if (!e.isPrimary) return
    if (e.pointerType === 'touch') return hide()
    canvas.style.translate = e.clientX - toe.x + 'px ' + (e.clientY - toe.y) + 'px'
    canvas.hidden = false
    button.style.cursor = 'none'
  }
  button.addEventListener('pointerenter', move)
  button.addEventListener('pointermove', move)
  button.addEventListener('pointerdown', () => swing?.cancel())
  button.addEventListener('pointerleave', hide)
  button.addEventListener('pointercancel', hide)
  window.addEventListener('blur', hide)
  return () => {
    if (canvas.hidden || reduce.matches) return
    swing?.cancel()
    swing = canvas.animate(
      [
        { rotate: '0deg' },
        { rotate: '-11deg', offset: 0.25 },
        { rotate: '6deg', offset: 0.57 },
        { rotate: '0deg' },
      ],
      { duration: 190, easing: 'ease-out' },
    )
  }
}
