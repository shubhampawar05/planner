import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysInYear, monthGrid, phaseAt, weekOf } from '../../src/lib/dates'
import { dayScore, goalNow, goalPercent, goalsReached, habitsKept, habitStreak, isDue, level, reachesSummit, streak, totalProgress, weekStreak } from '../../src/lib/stats'
import { artOf, EMOJI, STICKERS, stickerRatio } from '../../src/lib/stickers'
import { collage, dropIn, look } from '../../src/lib/collage'
import { fileName, layout, PAPERS, pictures, wrap } from '../../src/lib/board'
import { imagePdf } from '../../src/lib/pdf'
import { parseAmount } from '../../src/lib/money'
import { contrast, readable, THEMES } from '../../src/lib/color'
import { plansDue } from '../../src/lib/reminders'
import { search } from '../../src/lib/search'
import { active, nextDay, repeatsOn, todosOn } from '../../src/lib/todos'
import type { Goal, Habit, Plan, Tick, Todo } from '../../src/db/types'

describe('dates', () => {
  it('covers every day of 2027 once', () => {
    const days = daysInYear(2027)
    expect(days).toHaveLength(365)
    expect(new Set(days).size).toBe(365)
    expect([days[0], days[58], days[59], days[364]]).toEqual(['2027-01-01', '2027-02-28', '2027-03-01', '2027-12-31'])
  })
  it('crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
  })
  it('builds whole weeks for a month', () => {
    const jan = monthGrid('2027-01', 1)
    expect(jan[0]).toBe('2026-12-28')
    expect(jan.length % 7).toBe(0)
    expect(jan).toContain('2027-01-31')
    expect(monthGrid('2027-02', 1)).toHaveLength(28)
    expect(weekOf('2027-01-13', 0)[0]).toBe('2027-01-10')
  })
  it('matches the times shown in the PDF', () => {
    expect(phaseAt(9)).toBe('sunrise')
    expect(phaseAt(19)).toBe('sunset')
    expect(phaseAt(2)).toBe('night')
  })
})

describe('stats', () => {
  it('knows which tick finishes the climb', () => {
    const [a, b] = [{ id: 'a' }, { id: 'b' }] as Habit[]
    expect(reachesSummit({ done: 0, left: [a, b] }, 'a')).toBe(false)
    expect(reachesSummit({ done: 1, left: [b] }, 'b')).toBe(true)
    expect(reachesSummit({ done: 1, left: [b] }, 'c')).toBe(false)
    expect(reachesSummit({ done: 2, left: [] }, 'c')).toBe(false) // Already at the top.
    expect(reachesSummit({ done: 0, left: [] }, 'c')).toBe(true) // An extra habit on a day off.
  })
  it('finds the self-counting goals that an entry completes', () => {
    const goal = (current: number, target: number, source?: string) => ({ current, target, source }) as Goal
    expect(goalsReached([goal(9, 10, 'workouts')], 'workouts', 1)).toHaveLength(1)
    expect(goalsReached([goal(8, 10, 'workouts'), goal(10, 10, 'workouts'), goal(9, 10), goal(9, 10, 'savings')], 'workouts', 1)).toHaveLength(0)
    expect(goalsReached([goal(0.7, 0.8, 'savings')], 'savings', 0.1)).toHaveLength(1)
    expect(goalsReached([goal(9, 10, 'savings')], 'savings', -5)).toHaveLength(0)
  })
  it('keeps a streak alive until the day is over', () => {
    const s = new Set(['2027-01-11', '2027-01-12', '2027-01-13'])
    expect(streak(s, '2027-01-13')).toBe(3)
    expect(streak(s, '2027-01-14')).toBe(3)
    expect(streak(s, '2027-01-15')).toBe(0)
  })
  it('caps goals and averages them', () => {
    const g = (current: number, target: number) => ({ current, target }) as Goal
    expect(goalPercent(g(15, 10))).toBe(100)
    expect(goalPercent(g(5, 0))).toBe(0)
    expect(totalProgress([g(50, 100), g(1, 2), g(0, 5)])).toBe(33)
    expect(totalProgress([g(100, 100), g(999, 1000)])).toBe(99)
    expect(totalProgress([])).toBe(0)
  })
  it('counts a habit only while it was in use', () => {
    const days = Array.from({ length: 10 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`)
    const habit = (id: string, more: Partial<Habit> = {}) => ({ id, ...more }) as Habit
    const ticks = (id: string, on: string[]) => on.map((date) => ({ id: `${id}:${date}`, habitId: id, date }) as Tick)
    const walk = ticks('walk', days)
    expect(habitsKept([], [], days)).toBeNull()
    expect(habitsKept([habit('walk')], walk.slice(0, 5), days)).toBe(50)
    // Added on the last day: one missed day, not ten.
    expect(habitsKept([habit('walk'), habit('read', { created: days[9] })], walk, days)).toBe(91)
    // Archived on the 6th: the days after are not missed, the days before still count.
    expect(habitsKept([habit('walk', { archived: days[5] })], walk.slice(0, 5), days)).toBe(100)
    // A tick filled in for a day before the habit was added.
    expect(habitsKept([habit('read', { created: days[9] })], ticks('read', [days[0]]), days)).toBe(50)
  })
  it('counts weeks for a habit done a few times a week', () => {
    // 13 January 2027 is a Wednesday; weeks start on Monday the 4th, 11th and 18th.
    const on = (...days: number[]) => new Set(days.map((n) => `2027-01-${String(n).padStart(2, '0')}`))
    expect(weekStreak(on(4, 6, 8), '2027-01-13', 3, 1)).toBe(1) // This week is not lost yet.
    expect(weekStreak(on(4, 6, 8, 11, 12, 13), '2027-01-13', 3, 1)).toBe(2)
    expect(weekStreak(on(4, 6, 8), '2027-01-18', 3, 1)).toBe(0)
    const gym = { id: 'gym', perWeek: 3 } as Habit
    expect(isDue(gym, on(), '2027-01-13', 1)).toBe(false) // Five days left.
    expect(isDue(gym, on(), '2027-01-15', 1)).toBe(true) // Three days left for three times.
    expect(isDue(gym, on(11, 12, 13), '2027-01-17', 1)).toBe(false)
    const walk = { id: 'walk' } as Habit
    const tick = (id: string) => ({ id: `${id}:2027-01-13`, habitId: id, date: '2027-01-13' }) as Tick
    expect(dayScore([gym, walk], [tick('walk')], '2027-01-13', 1)).toEqual({ done: 1, total: 1, left: [] })
    expect(dayScore([gym, walk], [tick('gym')], '2027-01-13', 1)).toEqual({ done: 1, total: 2, left: [walk] })
  })
  it('skips the days a habit is not meant for', () => {
    const art = { id: 'a', days: [2, 6] } as Habit // Tuesday and Saturday: 2, 5, 9, 12, 16 January.
    const on = (...days: string[]) => new Set(days.map((n) => `2027-01-${n}`))
    expect(habitStreak(art, on('02', '05', '09', '12'), '2027-01-15')).toBe(4)
    expect(habitStreak(art, on('02', '05', '09', '12'), '2027-01-16')).toBe(4) // Saturday is not over yet.
    expect(habitStreak(art, on('02', '05', '09', '12'), '2027-01-17')).toBe(0)
    expect(habitStreak(art, on('02', '09', '10', '12'), '2027-01-13')).toBe(3) // Missed the 5th; the 10th was extra.
    expect(habitStreak(art, on(), '2027-01-13')).toBe(0)
    expect(['2027-01-12', '2027-01-13'].map((x) => isDue(art, on(), x, 1))).toEqual([true, false])
    const days = Array.from({ length: 14 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`)
    const ticks = ['02', '05', '09'].map((n) => ({ id: `a:2027-01-${n}` }) as Tick)
    expect(habitsKept([art], ticks, days)).toBe(75)
  })
  it('keeps the monthly figure fair for a habit done a few times a week', () => {
    const days = (n: number) => Array.from({ length: n }, (_, i) => `2027-02-${String(i + 1).padStart(2, '0')}`) // Four whole weeks.
    const gym = { id: 'g', perWeek: 3 } as Habit
    const ticks = (...on: number[]) => on.map((n) => ({ id: `g:2027-02-${String(n).padStart(2, '0')}` }) as Tick)
    expect(habitsKept([gym], ticks(1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 26), days(28))).toBe(100)
    expect(habitsKept([gym], ticks(1, 2, 3, 4, 5, 6, 7), days(28))).toBe(25) // Extra days do not make up for other weeks.
    expect(habitsKept([gym], ticks(1, 3, 5), days(9))).toBe(100) // The second week can still be kept.
    expect(habitsKept([gym], ticks(1, 3, 5), days(13))).toBe(60) // Two of its three can't be made any more.
  })
  it('reads linked goals from the planner', () => {
    const d = { habits: [{ id: 'h' }] as Habit[], ticks: [{ habitId: 'h' }, { habitId: 'h' }, { habitId: 'x' }] as Tick[], deposits: [{ amount: 5050 }, { amount: -1000 }] as never[], workouts: [{}] as never[] }
    const now = (source?: string) => goalNow({ source, current: 7 } as Goal, d)
    expect([now(), now('habit:h'), now('habit:gone'), now('savings'), now('workouts')]).toEqual([7, 2, 7, 40.5, 1])
  })
  it('gives level 7 at the points shown in the PDF', () => {
    expect(level(0)).toBe(1)
    expect(level(5913)).toBe(7)
  })
})

describe('repeating to-dos', () => {
  const rule = (every: Todo['every'], date: string, until?: string) => ({ id: 'r', text: 'Bins', order: 1, done: false, every, date, until }) as Todo
  it('falls on the right days', () => {
    expect([repeatsOn(rule('day', '2027-01-13'), '2027-01-12'), repeatsOn(rule('day', '2027-01-13'), '2027-01-13')]).toEqual([false, true])
    expect(['2027-01-15', '2027-01-16', '2027-01-18'].map((x) => repeatsOn(rule('weekday', '2027-01-13'), x))).toEqual([true, false, true])
    expect(nextDay(rule('week', '2027-01-13'), '2027-01-14')).toBe('2027-01-20')
    expect(['2027-02-28', '2027-03-28', '2027-03-31'].map((x) => repeatsOn(rule('month', '2027-01-31'), x))).toEqual([true, false, true])
    expect(['2027-01-19', '2027-01-20'].map((x) => repeatsOn(rule('day', '2027-01-13', '2027-01-20'), x))).toEqual([true, false])
  })
  it('fills in the days that are not stored, once', () => {
    const r = rule('day', '2027-01-01')
    const ticked = { id: 'r:2027-01-02', text: 'Bins', date: '2027-01-02', done: true, order: 1, repeatId: 'r' } as Todo
    expect(todosOn([ticked], [r], '2027-01-02')).toEqual([ticked])
    expect(todosOn([ticked], [r], '2027-01-03')).toMatchObject([{ id: 'r:2027-01-03', done: false, repeatId: 'r' }])
    expect(active([r, rule('day', '2027-01-01', '2027-01-05')], '2027-01-05')).toEqual([r])
  })
})

describe('reminders', () => {
  it('come only in the minutes before a plan', () => {
    const plans = [{ id: 'a', date: '2027-01-13', time: '10:00' }, { id: 'b', date: '2027-01-14', time: '00:05' }, { id: 'c', date: '2027-01-13', time: '' }] as Plan[]
    const at = (d: string) => plansDue(plans, new Date(d).getTime(), 10).map((p) => p.id)
    expect([at('2027-01-13T09:49:00'), at('2027-01-13T09:50:00'), at('2027-01-13T10:00:00'), at('2027-01-13T10:01:00'), at('2027-01-13T23:56:00')]).toEqual([[], ['a'], ['a'], [], ['b']])
  })
})

describe('search', () => {
  it('ignores case and accents, shows the match, and puts the newest first', () => {
    const none = { plans: [], todos: [], days: [], content: [], goals: [], habits: [], transactions: [], meals: [], groceries: [], reviews: [], board: [], repeats: [] }
    const d = { ...none, plans: [{ id: 'p', title: 'Café with Ana', note: '', date: '2027-01-02' }], days: [{ id: 'j', kind: 'journal', date: '2027-01-05', value: `${'word '.repeat(40)}cafe\n${'word '.repeat(40)}` }, { id: 'm', kind: 'mood', date: '2027-01-05', value: 3 }], goals: [{ id: 'g', title: 'Open a CAFE', note: '' }] } as unknown as Parameters<typeof search>[0]
    const hits = search(d, ' cafe ')
    expect(hits.map((h) => h.kind)).toEqual(['Goal', 'Journal', 'Plan'])
    expect(hits[1].text).toMatch(/^….*cafe.*…$/)
    expect(search(d, 'c')).toEqual([])
    expect(search(d, 'zebra')).toEqual([])
  })
})

describe('money', () => {
  it.each([['12', 1200], ['1,234.50', 123450], ['1.234,5', 123450], ['0.1', 10], ['1,000', 100000], ['$5', 500]])('reads %s', (t, n) => expect(parseAmount(t)).toBe(n))
  it.each(['', 'abc', '0', '-5'])('rejects "%s"', (t) => expect(parseAmount(t)).toBeNull())
})

describe('colour', () => {
  it('makes any favourite colour readable on white', () => {
    for (const c of ['#ffffff', '#ffff00', '#000000', ...THEMES.flatMap((t) => [t.c1, t.c2])]) expect(contrast(readable(c), '#ffffff')).toBeGreaterThan(4.5)
  })
})

describe('vision board collage', () => {
  /** Repeatable random numbers. */
  const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const ratios = [1, 0.66, 1.5, 0.7, 1.78, 0.56, 0.75, 1.33]
  const make = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), kind: i % 8 === 3 ? 'note' as const : 'photo' as const, ratio: ratios[i % 8] }))
  const boxesOf = (items: ReturnType<typeof make>, spots: ReturnType<typeof collage>) => items.map((it) => ({ ...it, ...spots.get(it.id)! }))
  it('measures what is covered and what is hidden', () => {
    const items = [{ id: 'a', kind: 'photo' as const, ratio: 0.8 }, { id: 'b', kind: 'photo' as const, ratio: 0.8 }]
    const seen = look(items, new Map([['a', { x: 0, y: 0, w: 1, rot: 0, z: 1 }], ['b', { x: 0, y: 0, w: 0.5, rot: 0, z: 2 }]]))
    expect(seen.covered).toBe(1)
    expect(seen.leastSeen).toBeCloseTo(0.75)
  })
  it('covers the board while every item stays recognisable', () => {
    for (const n of [5, 8, 12, 24, 40]) for (const seed of [1, 22, 333, 4444, 55555]) {
      const spots = collage(make(n), seeded(seed))
      const { covered, leastSeen } = look(make(n), spots, 0.01)
      const boxes = boxesOf(make(n), spots)
      expect(covered, `${n} items`).toBeGreaterThan(0.84)
      expect(leastSeen, `${n} items`).toBeGreaterThan(0.5)
      const areas = boxes.filter((b) => b.kind === 'photo').map((b) => b.w * b.w * b.ratio)
      if (n > 5) expect(Math.max(...areas) / Math.min(...areas), `${n} items`).toBeGreaterThan(1.8)
    }
  })
  it('keeps everything on the board, with notes on top', () => {
    for (const n of [1, 2, 3, 4, 9, 30]) {
      const boxes = boxesOf(make(n), collage(make(n), seeded(7)))
      for (const b of boxes) {
        expect(Math.min(b.x, b.y), `${n} items`).toBeGreaterThanOrEqual(0)
        expect(b.x + b.w, `${n} items`).toBeLessThanOrEqual(1)
        expect(b.y + b.w * b.ratio, `${n} items`).toBeLessThanOrEqual(0.8)
      }
      for (const b of boxes) if (b.kind === 'note') expect(b.w, 'notes stay readable').toBeGreaterThan(n > 24 ? 0.2 : 0.23)
      const z = (kind: string) => boxes.filter((b) => b.kind === kind).map((b) => b.z)
      expect(Math.min(...z('note'), Infinity)).toBeGreaterThan(Math.max(...z('photo')))
    }
  })
  it('does not bury one of just a few photos', () => {
    for (const n of [2, 3, 4]) for (const seed of [1, 22, 333, 4444]) expect(look(make(n), collage(make(n), seeded(seed))).leastSeen, `${n} items`).toBeGreaterThan(0.6)
  })
  it('puts stickers and words on top, on the board and clear of notes', () => {
    const small = [...Object.keys(STICKERS).map((id) => ({ id, kind: 'sticker' as const, ratio: stickerRatio(id) })), { id: 'w1', kind: 'word' as const, ratio: 0.3 }, { id: 'w2', kind: 'word' as const, ratio: 0.12 }]
    for (const n of [0, 1, 12]) {
      const base = make(n)
      const spots = collage([...small, ...base], seeded(5))
      expect(spots.size).toBe(n + small.length)
      const under = Math.max(0, ...base.map((it) => spots.get(it.id)!.z))
      const notes = base.filter((it) => it.kind === 'note').map((it) => ({ ...it, ...spots.get(it.id)! }))
      for (const it of small) {
        const s = spots.get(it.id)!
        expect(s.z).toBeGreaterThan(under)
        expect(Math.min(s.x, s.y)).toBeGreaterThan(0)
        expect(s.x + s.w).toBeLessThan(1)
        expect(s.y + s.w * it.ratio).toBeLessThan(0.8)
        const middle = { x: s.x + s.w / 2, y: s.y + (s.w * it.ratio) / 2 }
        for (const b of notes) expect(middle.x > b.x && middle.x < b.x + b.w && middle.y > b.y && middle.y < b.y + b.w * b.ratio, it.id).toBe(false)
      }
    }
  })
  it('adds a new sticker where there is room', () => {
    const half = [{ id: 'n', kind: 'note' as const, ratio: 1.6, x: 0, y: 0, w: 0.5 }]
    for (const seed of [1, 22, 333]) expect(dropIn({ kind: 'sticker', ratio: 1 }, half, seeded(seed)).x).toBeGreaterThan(0.45)
  })
  it('has artwork for every sticker, emoji and word style', () => {
    const piece = { color: '#ee8f7c', ratio: 1 }
    for (const text of [...Object.keys(STICKERS), ...EMOJI]) {
      const { parts } = artOf({ ...piece, kind: 'sticker', text })
      expect(parts.length, text).toBeGreaterThan(0)
      expect(JSON.stringify(parts), text).not.toMatch(/NaN|undefined/)
    }
    for (const style of ['bold', 'label', 'marker', 'from a newer version']) expect(artOf({ ...piece, kind: 'word', text: 'Travel', style }).parts.length).toBeGreaterThan(1)
  })
  it('gives a new mix each time, and copes with an empty board', () => {
    expect(collage(make(8), seeded(1))).not.toEqual(collage(make(8), seeded(2)))
    expect(collage([]).size).toBe(0)
  })
})

describe('vision board downloads', () => {
  const phone = { w: 1170, h: 2532 }
  it('keeps the board and title on the page, apart from each other, at every size', () => {
    for (const f of [...PAPERS, ...pictures(phone), ...pictures({ w: 2880, h: 1800 }), ...pictures({ w: 750, h: 1334 })]) {
      const { board: b, head } = layout(f)
      expect(b.h / b.w, f.id).toBeCloseTo(0.8)
      expect(f.w * f.h, f.id).toBeLessThan(16_777_216)
      for (const p of head ? [b, head] : [b]) {
        expect(Math.min(p.x, p.y, p.w, p.h), f.id).toBeGreaterThanOrEqual(0)
        expect(p.x + p.w, f.id).toBeLessThanOrEqual(f.w)
        expect(p.y + p.h, f.id).toBeLessThanOrEqual(f.h)
      }
      if (head) expect(head.x + head.w <= b.x || head.y + head.h <= b.y, f.id).toBe(true)
    }
  })
  it('sizes the wallpaper for an upright phone only', () => {
    const size = (s: { w: number; h: number }) => { const f = pictures(s).find((x) => x.id === 'wallpaper')!; return [f.w, f.h] }
    expect(size(phone)).toEqual([1170, 2532])
    expect(size({ w: 2880, h: 1800 })).toEqual([1290, 2796])
  })
  it('wraps notes at spaces, and inside words only when it must', () => {
    const lines = (t: string) => wrap(t, 8, (s) => s.length)
    expect(lines('Be brave\nevery  day')).toEqual(['Be brave', 'every', 'day'])
    expect(lines('go extraordinary')).toEqual(['go', 'extraord', 'inary'])
    expect(lines('')).toEqual([])
  })
  it('names files safely', () => {
    expect(fileName('Gabs', PAPERS[0])).toBe('Vision Board 2027 - Gabs.pdf')
    expect(fileName('A/B: आशा', pictures(phone)[1])).toBe('Vision Board 2027 - AB आशा post.jpg')
  })
  it('writes a PDF whose index points at each object', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9])
    const text = Buffer.from(imagePdf(jpeg, { w: 30, h: 20 }, { w: 297, h: 210 }, 'आशा')).toString('latin1')
    expect(text).toContain('/MediaBox [0 0 841.89 595.28]')
    expect(text).toContain('<FEFF0906')
    const table = Number(text.match(/startxref\n(\d+)/)![1])
    expect(text.slice(table, table + 4)).toBe('xref')
    const starts = [...text.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]))
    expect(starts).toHaveLength(6)
    starts.forEach((at, i) => expect(text.slice(at).startsWith(`${i + 1} 0 obj`)).toBe(true))
  })
})
