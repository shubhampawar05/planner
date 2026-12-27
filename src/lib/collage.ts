import type { BoardItem } from '../db/types'
import { TALL } from './board'

type Shape = Pick<BoardItem, 'id' | 'kind' | 'ratio'>
export type Spot = Pick<BoardItem, 'x' | 'y' | 'w' | 'rot' | 'z'>
interface Area { x: number; y: number; w: number; h: number }

/** The board is cut in two again and again, side by side or one above the other, until each piece holds one item. `wide` is a piece's width over its height. */
type Cut = { wide: number; item: Shape } | { wide: number; beside: boolean; a: Cut; b: Cut }

const EDGE = 0.02
/** Items are drawn this much larger than their piece, so neighbours overlap. */
const OVERLAP = [1.1, 1.24]
/** The narrowest a note can be, as a share of the board, for its text to fit on a phone. */
const NOTE_WIDTH = 0.235
const KEEP = 20
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

function cut(items: Shape[], target: number, random: () => number): Cut {
  if (items.length === 1) return { wide: 1 / items[0].ratio, item: items[0] }
  const at = clamp(Math.round(items.length * (0.25 + random() * 0.5)), 1, items.length - 1)
  const part = at / items.length
  const beside = random() < (target > 1.3 ? 0.9 : target < 0.75 ? 0.1 : 0.5)
  const a = cut(items.slice(0, at), beside ? target * part : target / part, random)
  const b = cut(items.slice(at), beside ? target * (1 - part) : target / (1 - part), random)
  return { wide: beside ? a.wide + b.wide : 1 / (1 / a.wide + 1 / b.wide), beside, a, b }
}

function place(c: Cut, area: Area, out: { item: Shape; area: Area }[] = []) {
  if ('item' in c) { out.push({ item: c.item, area }); return out }
  if (c.beside) {
    const w = (area.w * c.a.wide) / (c.a.wide + c.b.wide)
    place(c.a, { ...area, w }, out)
    place(c.b, { ...area, x: area.x + w, w: area.w - w }, out)
  } else {
    const h = (area.h * c.b.wide) / (c.a.wide + c.b.wide)
    place(c.a, { ...area, h }, out)
    place(c.b, { ...area, y: area.y + h, h: area.h - h }, out)
  }
  return out
}

/** Lower is better: pieces that suit their photos' shapes, some large and some small but none tiny, and notes a little above average so their text fits. */
function flaws(c: Cut, placed: { item: Shape; area: Area }[], target: number): number {
  const mean = (target * 1) / placed.length
  const sizes = placed.map(({ area }) => (area.w * area.h * target) / mean)
  const logs = sizes.map(Math.log)
  const middle = logs.reduce((a, b) => a + b, 0) / logs.length
  const spread = Math.sqrt(logs.reduce((sum, l) => sum + (l - middle) ** 2, 0) / logs.length)
  const notes = placed.reduce((sum, p, i) => sum + (p.item.kind === 'note' ? Math.abs(Math.log(sizes[i] / 1.3)) : 0), 0)
  return Math.abs(Math.log(c.wide / target)) * 4 + Math.max(0, 0.4 - Math.min(...sizes)) * 5 + Math.max(0, Math.max(...sizes) - 3.5) * 0.7 + Math.abs(spread - 0.5) + notes * 0.6
}

/** How good a finished collage looks: how much of the board is covered, and how much shows of the item that is hidden most. */
export function look(items: Shape[], spots: Map<string, Spot>, step = 0.02): { covered: number; leastSeen: number } {
  const boxes = items.map((it) => {
    const s = spots.get(it.id)!
    const angle = (-s.rot * Math.PI) / 180
    return { z: s.z, w: s.w / 2, h: (s.w * it.ratio) / 2, x: s.x + s.w / 2, y: s.y + (s.w * it.ratio) / 2, cos: Math.cos(angle), sin: Math.sin(angle), seen: 0, whole: 0 }
  }).sort((a, b) => b.z - a.z)
  let [points, covered] = [0, 0]
  for (let x = step / 2; x < 1; x += step) {
    for (let y = step / 2; y < TALL; y += step) {
      let top = true
      points++
      for (const b of boxes) {
        const [dx, dy] = [x - b.x, y - b.y]
        if (Math.abs(dx * b.cos - dy * b.sin) > b.w || Math.abs(dx * b.sin + dy * b.cos) > b.h) continue
        b.whole++
        if (top) { b.seen++; covered++; top = false }
      }
    }
  }
  return { covered: covered / points, leastSeen: Math.min(...boxes.map((b) => b.seen / Math.max(1, b.whole))) }
}

/** Mixes everything into a collage: different sizes, tilted, overlapping, with hardly any gaps. Photos keep their shape, and every call gives a new mix. */
export function collage(all: Shape[], random: () => number = Math.random): Map<string, Spot> {
  const small = all.filter(isSmall)
  const items = all.filter((it) => !isSmall(it))
  const spots = items.length ? cover(items, random) : new Map<string, Spot>()
  return scatter(small, items, spots, random)
}

const isSmall = (it: Pick<Shape, 'kind'>) => it.kind === 'sticker' || it.kind === 'word'
interface Box extends Area { kind: BoardItem['kind'] }
const boxOf = (it: Shape, s: Pick<Spot, 'x' | 'y' | 'w'>): Box => ({ kind: it.kind, x: s.x, y: s.y, w: s.w, h: s.w * it.ratio })
const shared = (a: Area, b: Area) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** Looks for a place where a sticker or word fills a gap or sits on an edge, not on a note, another sticker or the middle of a photo. */
function gap(w: number, h: number, boxes: Box[], random: () => number): { x: number; y: number } {
  let best = { cost: Infinity, x: 0, y: 0 }
  for (let i = 0; i < 90; i++) {
    const a = { x: 0.015 + random() * Math.max(0, 0.97 - w), y: 0.015 + random() * Math.max(0, TALL - 0.03 - h), w, h }
    let cost = 0
    for (const b of boxes) {
      if (b.kind === 'photo') cost += shared(a, { x: b.x + b.w / 4, y: b.y + b.h / 4, w: b.w / 2, h: b.h / 2 }) * 2
      else cost += shared(a, b) * 6
    }
    for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.5, 0.9]) {
      const [x, y] = [a.x + a.w * fx, a.y + a.h * fy]
      if (!boxes.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) cost -= (w * h) / 9
    }
    if (cost < best.cost) best = { cost, x: a.x, y: a.y }
  }
  return best
}

/** `size` is 1 for the usual size. Long shapes such as tape are wider; words go by the height of their letters. */
const smallWidth = (it: Pick<Shape, 'kind' | 'ratio'>, size: number) => (it.kind === 'word' ? Math.min(0.42, (0.085 * size) / it.ratio) : (it.ratio < 0.5 ? 0.22 : 0.12) * size)

/** Where a newly added sticker or word goes. */
export function dropIn(it: Pick<Shape, 'kind' | 'ratio'>, board: (Shape & Pick<Spot, 'x' | 'y' | 'w'>)[], random: () => number = Math.random): Omit<Spot, 'z'> {
  const w = smallWidth(it, 1)
  return { ...gap(w, w * it.ratio, board.map((b) => boxOf(b, b)), random), w, rot: Math.round((random() - 0.5) * (it.kind === 'word' ? 10 : 24)) }
}

function scatter(small: Shape[], items: Shape[], spots: Map<string, Spot>, random: () => number): Map<string, Spot> {
  const boxes = items.map((it) => boxOf(it, spots.get(it.id)!))
  const crowd = Math.min(1, Math.sqrt(14 / Math.max(1, small.length)))
  let z = items.length
  // Words are larger and must be read, so they choose their places first and lie on top.
  for (const it of [...small].sort((a, b) => Number(b.kind === 'word') - Number(a.kind === 'word'))) {
    const w = smallWidth(it, crowd * (0.8 + random() * 0.45))
    const { x, y } = gap(w, w * it.ratio, boxes, random)
    spots.set(it.id, { x, y, w, rot: Math.round((random() - 0.5) * (it.kind === 'word' ? 14 : 40)), z: ++z + (it.kind === 'word' ? small.length : 0) })
    boxes.push(boxOf(it, { x, y, w }))
  }
  return spots
}

function cover(items: Shape[], random: () => number): Map<string, Spot> {
  const shuffled = () => {
    const list = [...items]
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
    return list
  }
  const inner = { x: EDGE, y: EDGE, w: 1 - 2 * EDGE, h: TALL - 2 * EDGE }
  const target = inner.w / inner.h
  let kept: { score: number; placed: { item: Shape; area: Area }[] }[] = []
  for (let i = 0; i < clamp(30_000 / items.length, 200, 1500); i++) {
    const c = cut(shuffled(), target, random)
    const placed = place(c, { x: 0, y: 0, w: 1, h: 1 })
    const score = flaws(c, placed, target)
    if (kept.length < KEEP || score < kept[kept.length - 1].score) kept = [...kept, { score, placed }].sort((a, b) => a.score - b.score).slice(0, KEEP)
  }
  // The best cuts are finished with tilts and overlaps, and the one that looks best is used.
  let best = { score: -Infinity, spots: new Map<string, Spot>() }
  // A few photos can't cover the board without hiding each other, so for them smaller sizes are tried too.
  for (const { placed } of kept) for (const size of items.length > 4 ? [1, 1, 1] : [1, 0.88, 0.76]) {
    const spots = finish(placed, inner, size, random)
    const { covered, leastSeen } = look(items, spots)
    const score = covered + Math.min(leastSeen, 0.65) * 1.5
    if (score > best.score) best = { score, spots }
  }
  return best.spots
}

/** Turns pieces into tilted, overlapping items. */
function finish(placed: { item: Shape; area: Area }[], inner: Area, size: number, random: () => number): Map<string, Spot> {
  const spots = new Map<string, Spot>()

  // Smaller photos lie on larger ones, so none is buried, and notes on top so they can be read.
  const order = placed.map((p) => ({ ...p, height: (p.item.kind === 'note' ? 2 : 1) - p.area.w * p.area.h })).sort((a, b) => a.height - b.height)
  // On a crowded board notes shrink with the photos, or they would cover them.
  const least = Math.min(NOTE_WIDTH, Math.sqrt((1.3 * TALL) / placed.length / 0.7))
  order.forEach(({ item, area }, i) => {
    const [cw, ch] = [area.w * inner.w, area.h * inner.h]
    const [one, two] = [cw, ch / item.ratio]
    const grow = item.kind === 'note' ? 1 : OVERLAP[0] + random() * (OVERLAP[1] - OVERLAP[0])
    let w = Math.sqrt(one * two) * grow * size
    if (item.kind === 'note') w = clamp(w, least, 0.32)
    // Large photos tilt less, or their corners would cover too much.
    const most = clamp(1.6 / w, 1.5, 7)
    const rot = Math.round((random() * 2 - 1) * most * 10) / 10
    const angle = (Math.abs(rot) * Math.PI) / 180
    // The room a tilted item takes, for each 1 of its width.
    const [across, down] = [Math.cos(angle) + item.ratio * Math.sin(angle), Math.sin(angle) + item.ratio * Math.cos(angle)]
    w = Math.min(w, 0.9, 0.98 / across, (TALL - 0.02) / down)
    const [hw, hh] = [(w * across) / 2, (w * down) / 2]
    const cx = clamp(inner.x + (area.x + area.w / 2) * inner.w, hw + 0.01, 1 - hw - 0.01)
    const cy = clamp(inner.y + (area.y + area.h / 2) * inner.h, hh + 0.01, TALL - hh - 0.01)
    spots.set(item.id, { x: cx - w / 2, y: cy - (w * item.ratio) / 2, w, rot, z: i + 1 })
  })
  return spots
}
