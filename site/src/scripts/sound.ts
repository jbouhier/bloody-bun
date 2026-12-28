// Mono foley and synthesized effects. No audio context until the first interaction.
let ctx: AudioContext | undefined
let master: GainNode
let buffer: AudioBuffer
let enabled = true
// Two faded liquid tails, with the impact transients trimmed out.
const cuts = { trickle: 0, drops: 0.6 } as const
// Match the loudest 400 ms of each recording to a benchmark click.
// Raw loudness (LUFS): trickle -29.8, drops -28.8, knockout -19.5.
const levels = { trickle: 0.25, drops: 0.223, knockout: 0.055 }
let reel: AudioBuffer | undefined
let loading: Promise<void> | undefined
let nextHit: keyof typeof cuts = Math.random() < 0.5 ? 'trickle' : 'drops'
let lastChop = -1
const voices = new Set<AudioBufferSourceNode>()
function loadReel(context: AudioContext) {
  if (!loading)
    loading = fetch(import.meta.env.BASE_URL + 'drips.wav')
      .then(async (response) => {
        if (!response.ok) throw new Error('Foley unavailable')
        reel = await context.decodeAudioData(await response.arrayBuffer())
      })
      .catch(() => {
        loading = undefined
      })
  return loading
}
function play(cut: keyof typeof cuts, level: number, pitch: number) {
  if (!ctx || !enabled) return
  if (!reel) {
    void loadReel(ctx).then(() => {
      if (reel) play(cut, level, pitch)
    })
    return
  }
  const source = ctx.createBufferSource(),
    gain = ctx.createGain()
  source.buffer = reel
  source.playbackRate.value = pitch * (0.94 + 0.12 * Math.random())
  gain.gain.value = levels[cut] * level
  source.connect(gain).connect(master)
  if (voices.size >= 10) voices.values().next().value?.stop()
  voices.add(source)
  source.onended = () => voices.delete(source)
  source.start(ctx.currentTime, cuts[cut], 0.6)
}
let knockoutClip: Promise<AudioBuffer | undefined> | undefined
export function loadKnockout() {
  if (!ctx || !enabled) return
  const context = ctx
  knockoutClip ??= fetch(import.meta.env.BASE_URL + 'knockout.wav')
    .then(async (response) => {
      if (!response.ok) throw new Error('Knockout sound unavailable')
      return context.decodeAudioData(await response.arrayBuffer())
    })
    .catch(() => {
      knockoutClip = undefined
      return undefined
    })
  return knockoutClip
}
export function knockout() {
  const start = performance.now()
  void loadKnockout()?.then((clip) => {
    if (!ctx || !enabled || !clip || performance.now() - start > 300) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = clip
    gain.gain.value = levels.knockout
    source.connect(gain).connect(master)
    voices.add(source)
    source.onended = () => voices.delete(source)
    source.start()
  })
}
export function grab() {
  play('trickle', 0.32, 1.28)
}
export function chop() {
  if (!ctx || !enabled) return
  lastChop = ctx.currentTime
  splash(0.92)
}
function splash(level = 1) {
  if (!enabled || !ctx) return
  play(nextHit, level, 0.8 + Math.random() * 0.42)
  nextHit = nextHit === 'trickle' ? 'drops' : 'trickle'
}
export function bounce(strength: number) {
  if (!ctx || ctx.currentTime - lastChop < 0.38) return
  play('drops', strength, 1.1 + Math.random() * 0.55)
}
export function tone(
  from: number,
  to: number,
  seconds: number,
  level = 0.055,
  type: OscillatorType = 'sine',
  delay = 0,
  pan = 0,
) {
  if (!enabled || !ctx) return
  const start = ctx.currentTime + delay,
    osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    pos = ctx.createStereoPanner()
  pos.pan.value = pan
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
  osc.connect(gain).connect(pos).connect(master)
  osc.start(start)
  osc.stop(start + seconds)
}
export function rush(duration: number, level = 0.07) {
  if (!enabled || !ctx) return
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain(),
    t = ctx.currentTime
  src.buffer = buffer
  src.loop = true
  filter.type = 'bandpass'
  filter.Q.value = 1.6
  filter.frequency.setValueAtTime(220, t)
  filter.frequency.exponentialRampToValueAtTime(3900, t + duration * 0.6)
  filter.frequency.exponentialRampToValueAtTime(350, t + duration)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(level, t + duration * 0.45)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  src.connect(filter).connect(gain).connect(master)
  src.start()
  src.stop(t + duration)
}
export function impact(strength = 1) {
  splash(strength)
}
export function soundControls() {
  const toggles = document.querySelectorAll<HTMLButtonElement>('[data-sound],#sound')
  function activate() {
    if (typeof AudioContext === 'undefined') return
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.connect(ctx.destination)
      buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setValueAtTime(0.7, ctx.currentTime)
    void ctx.resume()
    void loadReel(ctx)
  }
  function unlock(event: Event) {
    if (
      !enabled ||
      (event.target instanceof Element && event.target.closest('#sound,[data-sound]'))
    )
      return
    if (!ctx) activate()
    else if (ctx.state === 'suspended') void ctx.resume()
  }
  for (const event of ['pointerdown', 'keydown', 'click'])
    document.addEventListener(event, unlock, true)
  for (const b of toggles)
    b.onclick = () => {
      enabled = !enabled
      if (enabled) {
        activate()
        splash()
      } else if (ctx) {
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.008)
        for (const source of voices) source.stop(ctx.currentTime + 0.04)
        voices.clear()
      }
      for (const button of toggles) {
        button.setAttribute('aria-pressed', String(enabled))
        const label = button.querySelector('span')
        if (label) label.textContent = enabled ? 'on' : 'off'
        button
          .querySelector('#waves')
          ?.setAttribute('d', enabled ? 'M14 7q3 3 0 6M17 4q5 6 0 12' : 'm14 8 4 4m0-4-4 4')
      }
    }
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return
    const b = e.target.closest('button,summary')
    if (b && !b.matches('#mascot,#sound,[data-sound],[data-fx]')) splash()
  })
}
