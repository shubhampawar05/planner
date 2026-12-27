import type { DayEntry, DayKind, Goal, Habit, Tick, Todo, Workout } from '../db/types'
import { addDays } from './dates'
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

/**
 * Share of habit days kept, in percent, or null when there were none.
 * A habit counts from the day it was added until the day it was archived; a tick outside that still counts.
 */
export function habitsKept(habits: Habit[], ticks: Tick[], days: string[]): number | null {
  const ticked = new Set(ticks.map((t) => t.id))
  let kept = 0
  let possible = 0
  for (const h of habits) {
    for (const day of days) {
      const on = ticked.has(`${h.id}:${day}`)
      if (on) kept++
      if (on || (day >= (h.created ?? '') && (!h.archived || day < h.archived))) possible++
    }
  }
  return possible ? Math.round((kept / possible) * 100) : null
}

export const last7 = (today: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))

export const goalPercent = (g: Pick<Goal, 'current' | 'target'>): number =>
  g.target > 0 ? Math.min(100, Math.max(0, (g.current / g.target) * 100)) : 0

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
