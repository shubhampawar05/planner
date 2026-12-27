import { describe, expect, it } from 'vitest'
import { addDays, addMonths, daysInYear, monthGrid, phaseAt, weekOf } from '../../src/lib/dates'
import { goalPercent, habitsKept, level, streak, totalProgress } from '../../src/lib/stats'
import { parseAmount } from '../../src/lib/money'
import { contrast, readable, THEMES } from '../../src/lib/color'
import type { Goal, Habit, Tick } from '../../src/db/types'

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
  it('gives level 7 at the points shown in the PDF', () => {
    expect(level(0)).toBe(1)
    expect(level(5913)).toBe(7)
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
