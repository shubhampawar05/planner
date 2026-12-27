import { mix } from '../lib/color'
import { rng, type Grade } from './grade'

export type Pt = [number, number]
const pts = (p: Pt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** A low-poly mountain: a spine splits it into a shaded left and a lit right. */
export function Peak({ x, y, base, l, r, seed, lit, shade, snow = 0, rows = 6, snowLit = '#ffffff', snowShade = '#d5dcf2', tone }: {
  x: number; y: number; base: number; l: number; r: number; seed: number
  lit: string; shade: string; snow?: number; rows?: number; snowLit?: string; snowShade?: string
  tone: (hex: string) => string
}) {
  const rand = rng(seed)
  const jitter = (n: number) => (rand() - 0.5) * n
  const h = base - y
  const left: Pt[] = [[x, y]]
  const right: Pt[] = [[x, y]]
  const spine: Pt[] = [[x, y]]
  const inL: Pt[] = [[x, y]]
  const inR: Pt[] = [[x, y]]
  for (let i = 1; i <= rows; i++) {
    const t = i / rows
    const last = i === rows
    const yy = (k: number) => (last ? base : y + h * t + jitter(h * k))
    const s = x + (last ? jitter(30) : jitter(l * 0.16)) + (i % 2 ? 1 : -1) * r * 0.05
    const lx = x - l * t ** 0.92 + (last ? 0 : jitter(l * 0.12))
    const rx = x + r * t ** 0.92 + (last ? 0 : jitter(r * 0.12))
    left.push([lx, yy(0.06)])
    right.push([rx, yy(0.06)])
    spine.push([s, yy(0.03)])
    inL.push([lerp(s, lx, 0.5 + jitter(0.3)), yy(0.08)])
    inR.push([lerp(s, rx, 0.5 + jitter(0.3)), yy(0.08)])
  }
  const faces: { p: Pt[]; fill: string }[] = []
  const strip = (a: Pt[], b: Pt[], colour: string) => {
    for (let i = 0; i < rows; i++) {
      const v1 = mix(colour, '#ffffff', rand() * 0.14)
      const v2 = mix(colour, '#2a2f66', rand() * 0.1)
      faces.push({ p: [a[i], b[i], b[i + 1]], fill: tone(v1) }, { p: [a[i], b[i + 1], a[i + 1]], fill: tone(v2) })
    }
  }
  strip(left, inL, shade)
  strip(inL, spine, mix(shade, lit, 0.18))
  strip(spine, inR, lit)
  strip(inR, right, mix(lit, shade, 0.22))

  const cap = (edge: Pt[], from: Pt[], colour: string) => {
    if (!snow) return null
    const at = (line: Pt[], t: number): Pt => {
      const f = t * rows
      const i = Math.min(rows - 1, Math.floor(f))
      return [lerp(line[i][0], line[i + 1][0], f - i), lerp(line[i][1], line[i + 1][1], f - i)]
    }
    const top = (line: Pt[], t: number) => [0, 0.33, 0.66, 1].map((k) => at(line, t * k))
    const e = at(edge, snow * 0.8)
    const s = at(from, snow)
    const zig: Pt[] = [0.2, 0.4, 0.6, 0.8].map((k, i) => [lerp(e[0], s[0], k), lerp(e[1], s[1], k) + (i % 2 ? 0.075 : -0.05) * h * (0.6 + snow)])
    return <polygon points={pts([...top(edge, snow * 0.8), ...zig, ...top(from, snow).reverse()])} fill={tone(colour)} stroke={tone(colour)} strokeWidth="2.5" strokeLinejoin="round" />
  }
  return (
    <g>
      {faces.map((f, i) => <polygon key={i} points={pts(f.p)} fill={f.fill} stroke={f.fill} strokeWidth="0.8" strokeLinejoin="round" />)}
      {cap(left, spine, snowShade)}
      {cap(right, spine, snowLit)}
    </g>
  )
}

export function Pine({ x, y, s = 1, color = '#4f9a80', snow, tone, shadow }: { x: number; y: number; s?: number; color?: string; snow?: boolean; tone: (h: string) => string; shadow?: string }) {
  const lit = tone(color)
  const dark = tone(mix(color, '#1f3a55', 0.42))
  const tiers = [[-104, 26, -58], [-80, 36, -30], [-52, 46, 0]]
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {shadow && <polygon points="0,4 -52,26 -14,34 6,10" fill={shadow} opacity="0.35" />}
      <rect x="-5" y="-4" width="10" height="14" fill={tone('#7a5647')} />
      {tiers.map(([top, w, bottom], i) => (
        <g key={i}>
          <polygon points={`0,${top} ${-w},${bottom} 0,${bottom + 5}`} fill={lit} />
          <polygon points={`0,${top} ${w},${bottom} 0,${bottom + 5}`} fill={dark} />
          {snow && <polygon points={`0,${top} ${-w * 0.55},${lerp(top, bottom, 0.55)} ${-w * 0.2},${lerp(top, bottom, 0.45)} 0,${lerp(top, bottom, 0.62)} ${w * 0.24},${lerp(top, bottom, 0.42)} ${w * 0.5},${lerp(top, bottom, 0.5)}`} fill={tone('#ffffff')} />}
        </g>
      ))}
    </g>
  )
}

export function Rock({ x, y, s = 1, color = '#a9a3cf', tone }: { x: number; y: number; s?: number; color?: string; tone: (h: string) => string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="-22,8 -14,-9 3,-13 18,-4 24,8" fill={tone(color)} />
      <polygon points="-14,-9 3,-13 -2,8 -22,8" fill={tone(mix(color, '#ffffff', 0.45))} />
    </g>
  )
}

export function Cabin({ x, y, s = 1, g }: { x: number; y: number; s?: number; g: Grade }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="-52,0 60,0 20,26 -70,16" fill={g.c('#55738a')} opacity="0.28" />
      <rect x="22" y="-92" width="13" height="34" fill={g.c('#96604a')} />
      <rect x="19" y="-97" width="19" height="8" rx="3" fill={g.c('#ffffff')} />
      <polygon points="-48,-38 0,-78 48,-38 48,0 -48,0" fill={g.c('#b9795a')} />
      {[-28, -18, -8].map((yy) => <rect key={yy} x="-48" y={yy} width="96" height="2" fill={g.c('#96604a')} opacity="0.6" />)}
      <polygon points="0,-90 -62,-36 -54,-31 0,-76 54,-31 62,-36" fill={g.c('#f6f4ff')} />
      <rect x="-9" y="-28" width="18" height="28" rx="2" fill={g.c('#7a4a3a')} />
      {[-37, 17].map((xx) => (
        <g key={xx}>
          <rect x={xx} y="-27" width="20" height="16" rx="2" fill={g.glow} />
          <path d={`M${xx + 10} -27v16M${xx} -19h20`} stroke={g.c('#ffffff')} strokeWidth="2" />
        </g>
      ))}
    </g>
  )
}

export function Cactus({ x, y, s = 1, tone }: { x: number; y: number; s?: number; tone: (h: string) => string }) {
  const body = 'M0 0V-78M0-28H-22V-52M0-40H22V-64'
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="-14" cy="4" rx="34" ry="5" fill={tone('#a35d4c')} opacity="0.35" />
      <path d={body} stroke={tone('#3f8a6e')} strokeWidth="15" />
      <path d={body} stroke={tone('#6db48d')} strokeWidth="5" transform="translate(-3 0)" />
    </g>
  )
}

export function BlossomTree({ x, y, s = 1, tone, seed = 1 }: { x: number; y: number; s?: number; tone: (h: string) => string; seed?: number }) {
  const rand = rng(seed)
  const puffs = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 13) * Math.PI * 2
    return { cx: Math.cos(a) * 34 * (0.4 + rand() * 0.7), cy: -78 + Math.sin(a) * 24 * (0.4 + rand() * 0.7), r: 15 + rand() * 10 }
  }).sort((a, b) => b.cy - a.cy)
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="-10" cy="3" rx="42" ry="6" fill={tone('#4a7a68')} opacity="0.3" />
      <path d="M-5 2C-3-22-6-40-16-60M4 2C3-20 6-42 18-62M0-30V-70" stroke={tone('#80584f')} strokeWidth="7" fill="none" strokeLinecap="round" />
      {puffs.map((p, i) => <circle key={i} {...p} fill={tone(['#e88fb0', '#f2a9c4', '#f8c3d6', '#fde0ea'][Math.min(3, Math.floor((i / 13) * 4))])} />)}
    </g>
  )
}

export function Flowers({ y0, y1, n, seed, colors, tone }: { y0: number; y1: number; n: number; seed: number; colors: string[]; tone: (h: string) => string }) {
  const rand = rng(seed)
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const y = lerp(y0, y1, rand())
        return <circle key={i} cx={rand() * 1600} cy={y} r={1.6 + ((y - y0) / (y1 - y0)) * 2.4} fill={tone(colors[i % colors.length])} />
      })}
    </g>
  )
}

/** Short strokes that give grass, sand or snow some texture. */
export function Blades({ y0, y1, n, seed, color, len = 9, lean = 2 }: { y0: number; y1: number; n: number; seed: number; color: string; len?: number; lean?: number }) {
  const rand = rng(seed)
  let d = ''
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, rand() ** 0.8)
    d += `M${(rand() * 1600).toFixed(0)} ${y.toFixed(0)}l${((rand() - 0.5) * lean * 2).toFixed(1)}-${(len * (0.5 + (y - y0) / (y1 - y0))).toFixed(1)}`
  }
  return <path d={d} stroke={color} strokeWidth="1.5" fill="none" opacity="0.45" />
}
