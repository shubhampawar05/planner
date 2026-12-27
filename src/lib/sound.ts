/** Small synthesised sounds, so there are no audio files to load or license. */
let ctx: AudioContext | null = null
let enabled = true
export const setSoundEnabled = (on: boolean) => { enabled = on }

function tone(freq: number, at: number, length: number, volume: number, type: OscillatorType = 'sine', slideTo?: number) {
  const c = ctx!
  const t = c.currentTime + at
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + length + 0.02)
}

const SOUNDS = {
  tick: () => { tone(620, 0, 0.12, 0.09); tone(930, 0.07, 0.2, 0.08) },
  untick: () => tone(520, 0, 0.14, 0.06, 'sine', 330),
  pop: () => tone(420, 0, 0.09, 0.07, 'triangle', 640),
  water: () => [0, 0.07, 0.15].forEach((t, i) => tone(330 + i * 110, t, 0.13, 0.08, 'sine', 700 + i * 140)),
  coin: () => { tone(1240, 0, 0.09, 0.05, 'triangle'); tone(1660, 0.07, 0.32, 0.06, 'triangle') },
  step: () => [0, 0.13].forEach((t) => tone(150, t, 0.09, 0.14, 'triangle', 80)),
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.45, 0.07, 'triangle')),
}

export function play(name: keyof typeof SOUNDS) {
  if (!enabled) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    SOUNDS[name]()
  } catch {
    // Sound is decoration; a browser without audio should not break a tick.
  }
}
