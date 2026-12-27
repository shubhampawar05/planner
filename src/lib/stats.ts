import type { DayEntry, DayKind, Deposit, Goal, Habit, Tick, Todo, Workout } from '../db/types'
import { addDays, parse, weekday, weekOf } from './dates'
import { GLASSES_PER_DAY } from '../config'

/** Days in a row ending today, or yesterday if today has nothing yet. */
export function streak(dates: Set<string>, today: string): number {
  let day = dates.has(today) ? today : addDays(today, -1)
  let n = 0
  while (dates.has(day)) {
    n++
    day = addDays(day, -1)
  }
  return n
}

export const weekCount = (dates: Set<string>, day: string, weekStart: number): number => weekOf(day, weekStart).filter((x) => dates.has(x)).length

/** Weeks in a row that reached the target. This week counts as soon as it does. */
export function weekStreak(dates: Set<string>, today: string, target: number, weekStart: number): number {
  let n = weekCount(dates, today, weekStart) >= target ? 1 : 0
  for (let day = addDays(today, -7); weekCount(dates, day, weekStart) >= target; day = addDays(day, -7)) n++
  return n
}

/** Whether a day is one of the habit's chosen weekdays. Every day is, when none were chosen. */
export const isHabitDay = (h: Habit, date: string): boolean => !h.days || h.days.includes(parse(date).getDay())

/** Like `streak`, but the days a habit is not meant for neither break it nor are needed. An extra tick counts. */
export function habitStreak(h: Habit, dates: Set<string>, today: string): number {
  if (!h.days) return streak(dates, today)
  let left = [...dates].filter((x) => x <= today).length
  let n = 0
  for (let day = today; left > 0; day = addDays(day, -1)) {
    if (dates.has(day)) { n++; left-- } else if (day !== today && isHabitDay(h, day)) break
  }
  return n
}

/** Whether a habit still has to be ticked today. One done a few times a week can wait until only just enough days are left. */
export function isDue(h: Habit, dates: Set<string>, today: string, weekStart: number): boolean {
  if (dates.has(today) || !isHabitDay(h, today)) return false
  return !h.perWeek || h.perWeek - weekCount(dates, today, weekStart) >= 7 - weekday(today, weekStart)
}

export function byHabit(ticks: Tick[]): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>()
  for (const t of ticks) (m.get(t.habitId) ?? m.set(t.habitId, new Set()).get(t.habitId)!).add(t.date)
  return m
}

/** Today's habits: those ticked, and those still due. A habit on a day off is in neither. */
export function dayScore(habits: Habit[], ticks: Tick[], today: string, weekStart: number): { done: number; total: number; left: Habit[] } {
  const dates = byHabit(ticks)
  const done = habits.filter((h) => dates.get(h.id)?.has(today)).length
  const left = habits.filter((h) => isDue(h, dates.get(h.id) ?? new Set(), today, weekStart))
  return { done, total: done + left.length, left }
}

/** Whether ticking this habit finishes the day's climb. `score` is the day before the tick. */
export const reachesSummit = (score: { done: number; left: Habit[] }, id: string): boolean =>
  score.left.every((h) => h.id === id) && (score.left.length > 0 || score.done === 0)

/**
 * Share of habit days kept, in percent, or null when there were none.
 * A habit counts from the day it was added until the day it was archived; a tick outside that still counts.
 * A few-times-a-week habit counts its weekly target, shared out over the days of the week that are in `days`.
 */
export function habitsKept(habits: Habit[], ticks: Tick[], days: string[], weekStart = 1): number | null {
  const ticked = new Set(ticks.map((t) => t.id))
  let kept = 0
  let possible = 0
  const last = days.at(-1) ?? ''
  for (const h of habits) {
    const weeks = new Map<string, { on: number; of: number }>()
    for (const day of days) {
      const on = ticked.has(`${h.id}:${day}`)
      const of = on || (isHabitDay(h, day) && day >= (h.created ?? '') && (!h.archived || day < h.archived))
      const key = h.perWeek ? weekOf(day, weekStart)[0] : ''
      const week = weeks.get(key) ?? { on: 0, of: 0 }
      weeks.set(key, { on: week.on + Number(on), of: week.of + Number(of) })
    }
    for (const [start, { on, of }] of weeks) {
      let need = h.perWeek ? (h.perWeek * of) / 7 : of
      // Days still to come in the last week may yet make up for the ones missed.
      if (h.perWeek && start && addDays(start, 6) > last) need = Math.min(need, Math.max(on, h.perWeek - 6 + weekday(last, weekStart)))
      kept += Math.min(on, need)
      possible += need
    }
  }
  return possible ? Math.round((kept / possible) * 100) : null
}

export const last7 = (today: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

export const goalPercent = (g: Pick<Goal, 'current' | 'target'>): number =>
  g.target > 0 ? Math.min(100, Math.max(0, (g.current / g.target) * 100)) : 0

/** A linked goal reads its progress from the planner. If the habit is gone, it shows the value last saved with the goal. */
export function goalNow(g: Goal, d: { habits: Habit[]; ticks: Tick[]; deposits: Deposit[]; workouts: Workout[] }): number {
  if (g.source === 'savings') return Math.max(0, d.deposits.reduce((s, x) => s + x.amount, 0) / 100)
  if (g.source === 'workouts') return d.workouts.length
  const habit = d.habits.find((h) => g.source === `habit:${h.id}`)
  return habit ? d.ticks.filter((t) => t.habitId === habit.id).length : g.current
}

/** Goals counting from `source` that adding `by` completes. Rounded, because money goals add up fractions. */
export const goalsReached = (goals: Goal[], source: string, by: number): Goal[] =>
  goals.filter((g) => g.source === source && g.current < g.target && Math.round((g.current + by) * 100) / 100 >= g.target)

/** Average of all goals, each counting equally. */
export const totalProgress = (goals: Goal[]): number =>
  goals.length ? Math.floor(goals.reduce((sum, g) => sum + goalPercent(g), 0) / goals.length) : 0

export function points(d: { ticks: Tick[]; todos: Todo[]; days: DayEntry[]; workouts: Workout[] }): number {
  const count = (kind: DayKind, ok: (v: number | string) => boolean = () => true) =>
    d.days.filter((e) => e.kind === kind && ok(e.value)).length
  return (
    d.ticks.length * 10 +
    d.workouts.length * 10 +
    d.todos.filter((t) => t.done).length * 5 +
    count('mood') * 5 +
    count('journal') * 5 +
    count('water', (v) => Number(v) >= GLASSES_PER_DAY) * 5
  )
}

export const level = (pts: number): number => Math.floor(Math.sqrt(pts / 150)) + 1
