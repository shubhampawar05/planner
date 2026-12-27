import { HABIT_COLORS } from '../config'
import { play } from './sound'

let last = -Infinity
/** Confetti and a cheer. One tap can finish two things at once, which is still one celebration. */
export function celebrate() {
  if (performance.now() - last < 1000) return
  last = performance.now()
  confetti()
  play('cheer')
}

function confetti() {
  if (document.documentElement.dataset.motion === 'off') return
  const canvas = document.createElement('canvas')
  canvas.className = 'confetti'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = innerWidth
  canvas.height = innerHeight
  document.body.append(canvas)
  const g = canvas.getContext('2d')
  if (!g) return canvas.remove()
  const bits = Array.from({ length: 150 }, (_, i) => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.5,
    vx: (Math.random() - 0.5) * 60,
    vy: 180 + Math.random() * 200,
    size: 6 + Math.random() * 7,
    spin: Math.random() * 6,
    color: HABIT_COLORS[i % HABIT_COLORS.length],
  }))
  const start = performance.now()
  let last = start
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const age = (now - start) / 1000
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.globalAlpha = Math.max(0, Math.min(1, 4 - age))
    for (const b of bits) {
      b.x += (b.vx + Math.sin(age * 3 + b.spin) * 30) * dt
      b.y += b.vy * dt
      g.save()
      g.translate(b.x, b.y)
      g.rotate(age * 2 + b.spin)
      g.scale(1, Math.cos(age * 5 + b.spin))
      g.fillStyle = b.color
      g.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66)
      g.restore()
    }
    if (age < 4) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
