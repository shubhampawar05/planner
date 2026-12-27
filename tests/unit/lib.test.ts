import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysInYear, monthGrid, phaseAt, weekOf } from '../../src/lib/dates'
import { dayScore, goalNow, goalPercent, goalsReached, habitsKept, habitStreak, isDue, level, reachesSummit, streak, totalProgress, weekStreak } from '../../src/lib/stats'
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
