import { YEAR } from '../config'
import type { BoardItem } from '../db/types'
import { mix, readable } from './color'

/**
 * A sticker or word as a list of parts, 100 high. The page draws them as SVG and downloads draw them
 * on a canvas, both from this list, so the two always match.
 */
export type Part = { fill?: string; stroke?: string; width?: number; shadow?: boolean } & ({ d: string } | { text: string; font: string; x: number; y: number })
export interface Art { w: number; h: number; parts: Part[] }

const INK = '#232858'
const round = (n: number) => Math.round(n * 10) / 10
const at = (angle: number, r: number) => { const a = ((angle - 90) * Math.PI) / 180; return `${round(50 + r * Math.cos(a))} ${round(50 + r * Math.sin(a))}` }
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const star = (points: number, outer: number, inner: number) => `M${Array.from({ length: points * 2 }, (_, i) => at((i * 180) / points, i % 2 ? inner : outer)).join('L')}Z`
const petals = (n: number, r: number, spread: number, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + (i * 360) / n; return `M50 50C${at(a - spread, r)} ${at(a + spread, r)} 50 50Z` }).join('')

interface Tones { main: string; light: string; dark: string }
interface Drawing { name: string; ratio?: number; /** Its outer edge, which gets the white border. */ edge?: string; parts: (t: Tones) => Part[] }
const HEART = 'M50 87C22 66 10 50 10 34A20.500 20.500 0 0 1 50 27A20.500 20.500 0 0 1 90 34C90 50 78 66 50 87Z'
const CLOUD = 'M26 76A18 18 0 0 1 24 40A24 24 0 0 1 69 33A21 21 0 0 1 76 76Z'
const LEAF = 'M14 86C8 42 38 12 88 12C92 60 62 92 14 86Z'
const CROWN = 'M14 78L10 30L32 50L50 18L68 50L90 30L86 78Z'
const BALLOON = 'M50 72C28 60 22 46 22 34A28 26 0 0 1 78 34C78 46 72 60 50 72Z'
const MOON = 'M62 12A40 40 0 1 0 88 66A34 34 0 0 1 62 12Z'
const TAPE = 'M6 8L330 8L322 26L330 42L322 58L330 74L322 92L6 92L14 74L6 58L14 42L6 26Z'

export const STICKERS: Record<string, Drawing> = {
  heart: { name: 'Heart', edge: HEART, parts: (t) => [{ d: HEART, fill: t.main }, { d: 'M24 36A10 10 0 0 1 33 25', stroke: t.light, width: 6 }] },
  star: { name: 'Star', edge: star(5, 42, 19), parts: (t) => [{ d: star(5, 42, 19), fill: t.main, stroke: t.main, width: 6 }, { d: star(5, 20, 9), fill: t.light }] },
  daisy: { name: 'Daisy', edge: petals(8, 56, 24), parts: (t) => [{ d: petals(8, 56, 24), fill: t.main }, { d: petals(8, 34, 14), fill: t.light }, { d: circle(50, 50, 11), fill: '#f3c14f' }] },
  blossom: { name: 'Blossom', edge: petals(5, 64, 40), parts: (t) => [{ d: petals(5, 64, 40), fill: t.main }, { d: petals(5, 34, 12), fill: t.dark }, { d: circle(50, 50, 7), fill: '#fff3c4' }] },
  sparkle: { name: 'Sparkle', edge: 'M50 8Q56 44 92 50Q56 56 50 92Q44 56 8 50Q44 44 50 8Z', parts: (t) => [{ d: 'M50 8Q56 44 92 50Q56 56 50 92Q44 56 8 50Q44 44 50 8Z', fill: t.main }, { d: circle(82, 20, 6) + circle(20, 82, 4), fill: t.light }] },
  sun: { name: 'Sun', edge: star(12, 43, 31), parts: (t) => [{ d: star(12, 43, 31), fill: t.main }, { d: circle(50, 50, 22), fill: t.light }] },
  moon: { name: 'Moon', edge: MOON, parts: (t) => [{ d: MOON, fill: t.main }, { d: circle(36, 48, 5) + circle(48, 68, 4) + circle(30, 64, 3), fill: t.light }] },
  cloud: { name: 'Cloud', edge: CLOUD, parts: (t) => [{ d: CLOUD, fill: t.light }, { d: 'M30 66H70', stroke: t.main, width: 5 }] },
  rainbow: { name: 'Rainbow', edge: 'M8 76A42 42 0 0 1 92 76L70 76A20 20 0 0 0 30 76Z', parts: () => ['#ee8f7c', '#e8c552', '#74b981', '#7aa5e6'].map((stroke, i) => ({ d: `M${12 + i * 6} 74A${38 - i * 6} ${38 - i * 6} 0 0 1 ${88 - i * 6} 74`, stroke, width: 6.5 })) },
  leaf: { name: 'Leaf', edge: LEAF, parts: (t) => [{ d: LEAF, fill: t.main }, { d: 'M18 82L74 26M40 60V38M40 60H62M56 44V28M56 44H72', stroke: t.light, width: 3.5 }] },
  butterfly: { name: 'Butterfly', edge: 'M50 48C40 8 6 10 10 34C12 52 34 54 44 54C22 56 18 84 34 86C46 86 50 66 50 58C50 66 54 86 66 86C82 84 78 56 56 54C66 54 88 52 90 34C94 10 60 8 50 48Z', parts: (t) => [
    { d: 'M50 48C40 8 6 10 10 34C12 52 34 54 44 54C22 56 18 84 34 86C46 86 50 66 50 58C50 66 54 86 66 86C82 84 78 56 56 54C66 54 88 52 90 34C94 10 60 8 50 48Z', fill: t.main },
    { d: circle(27, 32, 8) + circle(73, 32, 8) + circle(35, 72, 5) + circle(65, 72, 5), fill: t.light }, { d: 'M50 34V78', stroke: INK, width: 5 }] },
  crown: { name: 'Crown', edge: CROWN, parts: (t) => [{ d: CROWN, fill: t.main, stroke: t.main, width: 5 }, { d: 'M18 69H82', stroke: t.dark, width: 5 }, { d: circle(50, 54, 6) + circle(29, 60, 4) + circle(71, 60, 4), fill: t.light }] },
  balloon: { name: 'Balloon', edge: `${BALLOON}M50 72L44 80L56 80Z`, parts: (t) => [{ d: 'M50 80Q42 87 50 95', stroke: INK, width: 2.5 }, { d: `${BALLOON}M50 72L44 80L56 80Z`, fill: t.main }, { d: 'M33 34A17 15 0 0 1 45 19', stroke: t.light, width: 6 }] },
  smile: { name: 'Smile', edge: circle(50, 50, 40), parts: (t) => [{ d: circle(50, 50, 40), fill: t.main }, { d: circle(37, 42, 5) + circle(63, 42, 5), fill: INK }, { d: 'M31 58Q50 80 69 58', stroke: INK, width: 5 }] },
  arrow: { name: 'Arrow', ratio: 0.6, edge: 'M14 74Q66 96 138 36L110 32M138 36L132 64', parts: (t) => [{ d: 'M14 74Q66 96 138 36M110 32L138 36L132 64', stroke: t.main, width: 11 }] },
  tape: { name: 'Tape', ratio: 0.3, parts: (t) => [{ d: TAPE, fill: `${t.light}d9`, shadow: true }, { d: 'M50 10L26 90M100 10L76 90M150 10L126 90M200 10L176 90M250 10L226 90M300 10L276 90', stroke: `${t.main}80`, width: 12 }] },
}
export const EMOJI = ['✈️', '🏡', '🚗', '💍', '👶', '🐶', '🎓', '💰', '📚', '🏖️', '💪', '🧘', '🎸', '📷', '🏆', '☕', '🌍', '🥗', '🏃', '🎨', '💼', '🕊️', '🍀', '🎉']

export const WORDS = ['Dream big', 'Travel', 'Family', 'Good health', 'Love', 'New home', 'Financial freedom', 'Career', 'Be brave', 'Peace', 'Adventure', 'Gratitude', 'Grow', String(YEAR)]
export const WORD_STYLES = [{ value: 'bold', label: 'Bold' }, { value: 'label', label: 'Label' }, { value: 'marker', label: 'Marker' }] as const
export type WordStyle = (typeof WORD_STYLES)[number]['value']
const FONTS: Record<WordStyle, string> = {
  bold: "800 62px 'Fraunces Variable', Georgia, serif",
  label: "800 46px 'Manrope Variable', system-ui, sans-serif",
  marker: "italic 600 60px 'Fraunces Variable', Georgia, serif",
}
const styleOf = (style?: string): WordStyle => (style && style in FONTS ? (style as WordStyle) : 'bold')
const shown = (text: string, style: WordStyle) => (style === 'label' ? text.toUpperCase() : text)

/** Waits for the fonts words are drawn in. One that can't load falls back, on the page and in downloads alike. */
export const wordFonts = (text: string) => Promise.all(Object.values(FONTS).map((f) => document.fonts.load(f, text + text.toUpperCase()))).catch(console.error)

/** A word's height as a share of its width, which depends on its font. */
export async function wordRatio(text: string, style: string): Promise<number> {
  await wordFonts(text)
  const c = document.createElement('canvas').getContext('2d')!
  const s = styleOf(style)
  c.font = FONTS[s]
  return 100 / (c.measureText(shown(text, s)).width + 44)
}
export const stickerRatio = (id: string) => STICKERS[id]?.ratio ?? 1

type Look = Pick<BoardItem, 'kind' | 'text' | 'color' | 'ratio' | 'style'>
export function artOf({ kind, text, color, ratio, style }: Look): Art {
  const w = round(100 / ratio)
  if (kind === 'word') {
    const s = styleOf(style)
    const dark = readable(color)
    const word = { text: shown(text, s), font: FONTS[s], x: w / 2 }
    if (s === 'label') return { w, h: 100, parts: [{ d: `M16 14H${w - 16}A8 8 0 0 1 ${w - 8} 22V78A8 8 0 0 1 ${w - 16} 86H16A8 8 0 0 1 8 78V22A8 8 0 0 1 16 14Z`, fill: dark, shadow: true }, { ...word, y: 67, fill: '#fff' }] }
    if (s === 'marker') return { w, h: 100, parts: [{ ...word, y: 69, stroke: '#fff', width: 16, shadow: true }, { d: `M14 74L${w - 12} 66`, stroke: mix(color, '#ffffff', 0.25), width: 20 }, { ...word, y: 69, fill: INK }] }
    return { w, h: 100, parts: [{ ...word, y: 70, stroke: '#fff', width: 18, shadow: true }, { ...word, y: 70, fill: dark }] }
  }
  const drawing = STICKERS[text]
  if (!drawing) return { w, h: 100, parts: [{ text, font: '76px sans-serif', x: w / 2, y: 77, fill: INK, shadow: true }] }
  const parts = drawing.parts({ main: color, light: mix(color, '#ffffff', 0.55), dark: mix(color, INK, 0.3) })
  return { w, h: 100, parts: drawing.edge ? [{ d: drawing.edge, fill: text === 'arrow' ? undefined : '#fff', stroke: '#fff', width: text === 'arrow' ? 21 : 13, shadow: true }, ...parts] : parts }
}

/** Draws at 0,0 in a box of `w` by `h`. `scale` and `angle` are for the shadow, which canvas doesn't transform. */
export function paintArt(c: CanvasRenderingContext2D, art: Art, w: number, h: number, scale: number, angle: number) {
  c.save()
  c.scale(w / art.w, h / art.h)
  c.lineJoin = c.lineCap = 'round'
  c.textAlign = 'center'
  for (const p of art.parts) {
    c.shadowColor = p.shadow ? 'rgb(40 44 110 / 0.35)' : 'transparent' // As `.art` in pages.css
    c.shadowBlur = 5 * scale
    c.shadowOffsetX = -Math.sin(angle) * 2 * scale
    c.shadowOffsetY = Math.cos(angle) * 2 * scale
    if (p.stroke) { c.strokeStyle = p.stroke; c.lineWidth = p.width ?? 1 }
    if (p.fill) c.fillStyle = p.fill
    if ('d' in p) {
      const path = new Path2D(p.d)
      if (p.fill) c.fill(path)
      if (p.stroke) c.stroke(path)
    } else {
      c.font = p.font
      if (p.fill) c.fillText(p.text, p.x, p.y)
      if (p.stroke) c.strokeText(p.text, p.x, p.y)
    }
  }
  c.restore()
}
