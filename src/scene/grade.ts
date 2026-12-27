import { mix } from '../lib/color'
import type { Phase } from '../lib/dates'

/** Scene drawings use daylight colours; the grade turns them into any time of day. */
export interface Grade {
  phase: Phase
  dark: boolean
  /** Colour of a nearby object. */
  c: (hex: string) => string
  /** Colour of an object `d` (0–1) of the way to the horizon. */
  far: (hex: string, d: number) => string
  sky: [string, string, string]
  sun: string
  /** Lit windows, lamps and fires. */
  glow: string
}

const LIGHT: Record<Phase, { tint: string; amount: number; sky: [string, string, string]; sun: string }> = {
  sunrise: { tint: '#ffdfd6', amount: 0.2, sky: ['#c4c6e8', '#f2d0d2', '#ffe7c2'], sun: '#fff3c9' },
  day: { tint: '#ffffff', amount: 0.04, sky: ['#9cc4f3', '#c6def9', '#eef4fc'], sun: '#fffbe0' },
  sunset: { tint: '#8d4a80', amount: 0.4, sky: ['#74508f', '#dc8497', '#ffcd95'], sun: '#ffe9ad' },
  night: { tint: '#1a2150', amount: 0.66, sky: ['#141839', '#2a3169', '#575a98'], sun: '#f4f1dc' },
}

export function makeGrade(phase: Phase, skyTint: string): Grade {
  const l = LIGHT[phase]
  const sky = l.sky.map((s, i) => mix(s, skyTint, phase === 'night' ? 0.05 : 0.1 + i * 0.03)) as Grade['sky']
  const c = (hex: string) => mix(hex, l.tint, l.amount)
  return {
    phase,
    dark: phase === 'night' || phase === 'sunset',
    c,
    far: (hex, d) => mix(c(hex), sky[2], d),
    sky,
    sun: l.sun,
    glow: phase === 'night' || phase === 'sunset' ? '#ffe08a' : c('#cfe0ee'),
  }
}

/** Small seeded random generator, so every render draws the same mountain. */
export function rng(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
