import type { Repeat, Todo } from '../db/types'
import { addDays, daysInMonth, fmt, monthOf, parse } from './dates'

export const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'day', label: 'Every day' }, { value: 'weekday', label: 'Monday to Friday' }, { value: 'week', label: 'Every week' }, { value: 'month', label: 'Every month' },
]

export function repeatText(r: Todo): string {
  if (r.every === 'week') return `Every ${fmt(r.date, { weekday: 'long' })}`
  if (r.every === 'month') return `Monthly, day ${Number(r.date.slice(8))}`
  return REPEATS.find((x) => x.value === r.every)?.label ?? ''
}

/** Whether a repeating to-do falls on a date. `date` is its first day and `until` the day it stopped. */
export function repeatsOn(r: Todo, date: string): boolean {
  if (!r.every || date < r.date || (r.until && date >= r.until)) return false
  const day = parse(date).getDay()
  if (r.every === 'weekday') return day > 0 && day < 6
  if (r.every === 'week') return day === parse(r.date).getDay()
  // The 31st becomes the last day of a shorter month.
  if (r.every === 'month') return date === daysInMonth(monthOf(date)).slice(0, Number(r.date.slice(8))).at(-1)
  return r.every === 'day'
}

/** A day's to-dos. A repeating one is only stored for a day once it is ticked, so the rest are filled in here. */
export function todosOn(todos: Todo[], repeats: Todo[], date: string): Todo[] {
  const stored = todos.filter((t) => t.date === date)
  const ids = new Set(stored.map((t) => t.id))
  const due = repeats.filter((r) => repeatsOn(r, date) && !ids.has(`${r.id}:${date}`))
  return [...stored, ...due.map((r) => ({ id: `${r.id}:${date}`, updatedAt: 0, text: r.text, date, done: false, order: r.order, repeatId: r.id }))].sort((a, b) => a.order - b.order)
}

/** Repeating to-dos that have not been stopped. */
export const active = (repeats: Todo[], today: string): Todo[] => repeats.filter((r) => !r.until || (r.until > today && r.until > r.date))

export const nextDay = (r: Todo, today: string): string | undefined => {
  const from = r.date > today ? r.date : today
  return Array.from({ length: 32 }, (_, i) => addDays(from, i)).find((x) => repeatsOn(r, x))
}
