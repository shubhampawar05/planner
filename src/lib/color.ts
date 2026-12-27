type RGB = [number, number, number]

export const toRgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
const toHex = (c: RGB): string => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')

/** `t` = 0 gives `a`, 1 gives `b`. */
export const mix = (a: string, b: string, t: number): string => {
  const [x, y] = [toRgb(a), toRgb(b)]
  return toHex(x.map((v, i) => v + (y[i] - v) * t) as RGB)
}

const luminance = (hex: string): number => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Darkens a colour until it is readable on white, however pale the user's choice. */
export const readable = (hex: string, on = '#ffffff', ratio = 5.5): string => {
  let c = hex
  for (let i = 0; i < 24 && contrast(c, on) < ratio; i++) c = mix(c, '#141735', 0.1)
  return c
}

export interface Theme { id: string; name: string; c1: string; c2: string }
export const THEMES: Theme[] = [
  { id: 'lavender', name: 'Lavender haze', c1: '#d9c8f7', c2: '#8fb0ee' },
  { id: 'peach', name: 'Peach sorbet', c1: '#ffd0b5', c2: '#f29bb0' },
  { id: 'meadow', name: 'Meadow', c1: '#d8ecb4', c2: '#7fc4a8' },
  { id: 'lagoon', name: 'Lagoon', c1: '#b9ecec', c2: '#6ea6df' },
  { id: 'rose', name: 'Rose garden', c1: '#fad1de', c2: '#c08fd6' },
  { id: 'honey', name: 'Honey', c1: '#ffe9a8', c2: '#f0ac74' },
  { id: 'stone', name: 'River stone', c1: '#dfe3ea', c2: '#94a5bd' },
]
