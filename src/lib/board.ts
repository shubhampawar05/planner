import { YEAR } from '../config'
import type { BoardItem } from '../db/types'
import { contrast, mix } from './color'
import { artOf, paintArt, wordFonts } from './stickers'

/** Board height as a share of its width. */
export const TALL = 0.8
const INK = '#232858'
const SERIF = "'Fraunces Variable', Georgia, serif"
const DOTS = "'Doto Variable', ui-monospace, monospace"

/* ---------- What can be downloaded ---------- */
/** `side` puts the title beside the board, `top` above it, `wall` above it but clear of a lock screen's clock, `bare` leaves it out. */
export interface Format { id: string; label: string; hint: string; w: number; h: number; plan: 'side' | 'top' | 'wall' | 'bare'; mm?: { w: number; h: number } }

/** Phones can't draw pictures over about 16.7 million pixels, so posters stay just under it. */
const MAX_PIXELS = 16_000_000
const paper = (id: string, label: string, hint: string, w: number, h: number): Format => {
  const perMm = Math.min(300 / 25.4, Math.sqrt(MAX_PIXELS / (w * h)))
  return { id, label, hint, w: Math.floor(w * perMm), h: Math.floor(h * perMm), plan: 'side', mm: { w, h } }
}
export const PAPERS: Format[] = [
  paper('print', 'Print', 'An A4 page to print at home and keep where you see it.', 297, 210),
  paper('poster', 'Poster', 'An A3 page, twice as big, for a print shop to put on your wall.', 420, 297),
]

/** `screen` is this device's screen in real pixels; anything but an upright phone gets a common phone size. */
export function pictures(screen: { w: number; h: number }): Format[] {
  const ratio = screen.h / screen.w
  const phone = ratio >= 1.6 && ratio <= 2.6 && screen.w >= 600 && screen.w <= 1600
  const [w, h] = phone ? [Math.round(screen.w), Math.round(screen.h)] : [1290, 2796]
  return [
    { id: 'wallpaper', label: 'Wallpaper', hint: `For ${phone ? 'this' : 'your'} phone’s lock screen, with room for the clock.`, w, h, plan: 'wall' },
    { id: 'post', label: 'Post', hint: 'A square picture for Instagram, WhatsApp and other chats.', w: 2048, h: 2048, plan: 'top' },
    { id: 'board', label: 'Board only', hint: 'Just your photos and notes, without the year, title or name.', w: 2500, h: 2500 * TALL, plan: 'bare' },
  ]
}

export interface Place { x: number; y: number; w: number; h: number }
/** Where the board and the title go, in pixels. */
export function layout({ w, h, plan }: Pick<Format, 'w' | 'h' | 'plan'>): { board: Place; head: Place | null } {
  if (plan === 'bare') return { board: { x: 0, y: 0, w, h }, head: null }
  if (plan === 'side') {
    const [edge, gap, least] = [h * 0.057, h * 0.05, h * 0.2]
    const bw = Math.min(w - 2 * edge - gap - least, (h - 2 * edge) / TALL)
    const board = { x: w - edge - bw, y: (h - bw * TALL) / 2, w: bw, h: bw * TALL }
    return { board, head: { x: edge, y: board.y, w: board.x - gap - edge, h: board.h } }
  }
  const [bw, hh, gap] = [w * (plan === 'wall' ? 0.9 : 0.86), w * 0.15, w * 0.04]
  const y = plan === 'wall' ? h * 0.31 : (h - hh - gap - bw * TALL) / 2
  const x = (w - bw) / 2
  return { board: { x, y: y + hh + gap, w: bw, h: bw * TALL }, head: { x, y, w: bw, h: hh } }
}

/** Breaks text into lines the way the browser does on the board: at spaces and hyphens, and inside a word only when it is wider than a line. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const pieces = text.trim().replace(/\s+/g, ' ').split(/(?<=[ -])|(?<=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}])/u).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const piece of pieces) {
    if (measure((line + piece).trimEnd()) <= width) { line += piece; continue }
    if (line) lines.push(line.trimEnd())
    line = ''
    if (measure(piece.trimEnd()) <= width) { line = piece; continue }
    for (const { segment } of new Intl.Segmenter().segment(piece)) {
      if (line && measure((line + segment).trimEnd()) > width) { lines.push(line); line = '' }
      line += segment
    }
  }
  if (line.trim()) lines.push(line.trimEnd())
  return lines
}

export const fileName = (name: string, format: Format) =>
  `Vision Board ${YEAR}${name ? ` - ${name.replace(/[\p{Cc}\\/:*?"<>|]/gu, '').trim()}` : ''}${format.id === 'print' || format.id === 'board' ? '' : ` ${format.id}`}.${format.mm ? 'pdf' : 'jpg'}`

/* ---------- Drawing ---------- */
type Ctx = CanvasRenderingContext2D
const between = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r) }

/** A theme colour, made lighter until the title is easy to read on it. */
const backdrop = (hex: string, white: number) => {
  let out = mix(hex, '#ffffff', white)
  for (let i = 0; i < 24 && contrast(INK, out) < 5; i++) out = mix(out, '#ffffff', 0.12)
  return out
}

/** The same background as the planner's pages. */
function paintBackground(c: Ctx, w: number, h: number, c1: string, c2: string) {
  const a = (165 * Math.PI) / 180
  const half = (w * Math.abs(Math.sin(a)) + h * Math.abs(Math.cos(a))) / 2
  const [dx, dy] = [Math.sin(a) * half, -Math.cos(a) * half]
  const wash = c.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy)
  wash.addColorStop(0.1, backdrop(c1, 0.18))
  wash.addColorStop(1, backdrop(c2, 0.1))
  c.fillStyle = wash
  c.fillRect(0, 0, w, h)
  for (const [x, y, rx, ry, strength] of [[0.88, 0.3, 0.6, 0.5, 0.5], [0.08, 0.85, 0.5, 0.5, 0.38]]) {
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    glow.addColorStop(0, `rgb(255 255 255 / ${strength})`)
    glow.addColorStop(0.7, 'rgb(255 255 255 / 0)')
    c.save()
    c.translate(x * w, y * h)
    c.scale(rx * w, ry * w)
    c.fillStyle = glow
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
}

/** `--shadow` from the stylesheet, drawn only outside the item so see-through pictures stay clean. Canvas shadows ignore scale and rotation, so both are applied here. */
function paintShadow(c: Ctx, w: number, h: number, scale: number, angle: number) {
  for (const [y, blur, shrink, alpha] of [[18, 40, 18, 0.38], [2, 6, 0, 0.07]]) {
    if (w <= shrink * 2 || h <= shrink * 2) continue
    c.save()
    c.beginPath()
    c.rect(-w, -h - 80, w * 3, h * 3 + 160)
    c.roundRect(0, 0, w, h, 12)
    c.clip('evenodd')
    c.shadowColor = `rgb(40 44 110 / ${alpha})`
    c.shadowBlur = blur * scale
    c.shadowOffsetX = -Math.sin(angle) * y * scale
    c.shadowOffsetY = Math.cos(angle) * y * scale
    c.fillStyle = '#000'
    box(c, shrink, shrink, w - 2 * shrink, h - 2 * shrink, Math.max(0, 12 - shrink))
    c.fill()
    c.restore()
  }
}

function paintNote(c: Ctx, item: BoardItem, w: number, h: number) {
  const size = between(w * 0.11, 8, 34)
  const pad = w * 0.08
  c.save()
  box(c, 0, 0, w, h, 12)
  c.clip()
  c.fillStyle = mix(item.color, '#ffffff', 0.55)
  c.fillRect(0, 0, w, h)
  c.fillStyle = INK
  c.font = `560 ${size}px ${SERIF}`
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText('x')
  wrap(item.text, w - 2 * pad, (s) => c.measureText(s).width).forEach((line, i) => c.fillText(line, pad, pad + size * 1.2 * i + (size * 1.2 - up - down) / 2 + up))
  c.restore()
}

function paintPhoto(c: Ctx, img: HTMLImageElement, w: number, h: number, border: number) {
  const [iw, ih] = [w - 2 * border, h - 2 * border]
  c.save()
  box(c, border, border, iw, ih, Math.max(0, 12 - border))
  c.clip()
  // Fills the frame and crops the overflow, like `object-fit: cover`.
  const fill = Math.max(iw / img.naturalWidth, ih / img.naturalHeight)
  const [sw, sh] = [iw / fill, ih / fill]
  c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, border, border, iw, ih)
  c.restore()
  c.beginPath()
  c.roundRect(0, 0, w, h, 12)
  c.roundRect(border, border, iw, ih, Math.max(0, 12 - border))
  c.fillStyle = '#fff'
  c.fill('evenodd')
}

/** Sets the font at `size`, or smaller if the widest text would not fit. */
function fit(c: Ctx, texts: string[], font: (size: number) => string, size: number, width: number): number {
  c.font = font(size)
  const widest = Math.max(1, ...texts.map((t) => c.measureText(t).width))
  const fitted = Math.min(size, (size * width) / widest)
  c.font = font(fitted)
  return fitted
}
const serif = (size: number) => `560 ${size}px ${SERIF}`
const dots = (size: number) => `900 ${size}px ${DOTS}`

function paintHead(c: Ctx, head: Place, plan: Format['plan'], name: string) {
  c.fillStyle = INK
  if (plan === 'side') {
    let y = head.y
    const year = fit(c, [String(YEAR)], dots, head.w, head.w)
    y += year * 0.72
    c.fillText(String(YEAR), head.x, y)
    const title = fit(c, ['Vision', 'Board'], serif, head.w, head.w)
    c.fillText('Vision', head.x, y + title * 1.15)
    c.fillText('Board', head.x, y + title * 2.15)
    const size = fit(c, name.split(' '), serif, head.w * 0.2, head.w)
    const lines = wrap(name, head.w, (s) => c.measureText(s).width)
    lines.forEach((line, i) => c.fillText(line, head.x, head.y + head.h - size * 0.25 - (lines.length - 1 - i) * size * 1.15))
    return
  }
  const base = head.y + head.h * 0.56
  fit(c, ['Vision Board'], serif, head.w * 0.1, head.w * 0.66)
  c.fillText('Vision Board', head.x, base)
  c.textAlign = 'right'
  fit(c, [String(YEAR)], dots, head.w * 0.12, head.w * 0.3)
  c.fillText(String(YEAR), head.x + head.w, base)
  c.textAlign = 'left'
  fit(c, [name], serif, head.w * 0.05, head.w)
  c.fillText(name, head.x, head.y + head.h)
}

export interface Picture {
  items: BoardItem[]
  photo: (id: string) => Promise<string | undefined>
  /** The board on screen, in CSS pixels. Text and frames keep their size relative to it, so lines break in the same places. */
  shown: { width: number; border: number }
  name: string
  c1: string
  c2: string
}

/** Draws the board as a JPEG. `waiting` counts photos that sync has not brought to this device yet. */
export async function drawBoard(p: Picture, format: Format): Promise<{ image: Blob; waiting: number }> {
  // Canvas text does not wait for fonts. One that can't load falls back, as it does on the page.
  const words = `${p.name}${p.items.map((i) => i.text).join('')}Vision Board`
  await Promise.all([document.fonts.load(serif(20), words), document.fonts.load(dots(20), String(YEAR)), wordFonts(words)]).catch(console.error)
  const canvas = document.createElement('canvas')
  canvas.width = format.w
  canvas.height = format.h
  const c = canvas.getContext('2d')
  if (!c) throw new Error('No canvas')
  c.imageSmoothingQuality = 'high'
  paintBackground(c, format.w, format.h, p.c1, p.c2)
  const { board, head } = layout(format)
  if (head) paintHead(c, head, format.plan, p.name)

  const scale = board.w / p.shown.width
  c.save()
  box(c, board.x, board.y, board.w, board.h, head ? 22 * scale : 0)
  c.fillStyle = 'rgb(255 255 255 / 0.75)'
  c.fill()
  c.clip()
  c.translate(board.x, board.y)
  c.scale(scale, scale)
  let waiting = 0
  for (const item of [...p.items].sort((a, b) => a.z - b.z)) {
    const w = item.w * p.shown.width
    const h = w * item.ratio
    const angle = (item.rot * Math.PI) / 180
    // One at a time, so a phone never holds every photo at full size.
    const src = item.kind === 'photo' ? await p.photo(item.photoId) : undefined
    c.save()
    c.translate(item.x * p.shown.width + w / 2, item.y * p.shown.width + h / 2)
    c.rotate(angle)
    c.translate(-w / 2, -h / 2)
    if (item.kind === 'note') {
      paintShadow(c, w, h, scale, angle)
      paintNote(c, item, w, h)
    } else if (item.kind !== 'photo') {
      paintArt(c, artOf(item), w, h, scale, angle)
    } else if (src) {
      const img = new Image()
      img.src = src
      await img.decode()
      paintShadow(c, w, h, scale, angle)
      paintPhoto(c, img, w, h, p.shown.border)
    } else {
      waiting++
      box(c, 0, 0, w, h, 12)
      c.fillStyle = 'rgb(255 255 255 / 0.6)'
      c.fill()
    }
    c.restore()
  }
  c.restore()
  // Not `toBlob`: Chrome runs it only when idle, and the moving scene kept it waiting for seconds.
  const [kind, data = ''] = canvas.toDataURL('image/jpeg', 0.92).split(',')
  const image = new Blob([Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0))], { type: 'image/jpeg' })
  canvas.width = canvas.height = 0 // Safari frees the memory only then.
  if (!kind.includes('jpeg') || !image.size) throw new Error('The picture could not be made')
  return { image, waiting }
}
