/** Dates are local calendar days written as YYYY-MM-DD. */
const pad = (n: number) => String(n).padStart(2, '0')

export const iso = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Noon avoids daylight-saving shifts moving a date by a day. */
export const parse = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export const addDays = (s: string, n: number): string => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return iso(d)
}

export const monthOf = (s: string): string => s.slice(0, 7)

export const addMonths = (month: string, n: number): string => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1, 12)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export const daysInMonth = (month: string): string[] => {
  const [y, m] = month.split('-').map(Number)
  const n = new Date(y, m, 0).getDate()
  return Array.from({ length: n }, (_, i) => `${month}-${pad(i + 1)}`)
}

export const daysInYear = (year: number): string[] =>
  Array.from({ length: 12 }, (_, i) => daysInMonth(`${year}-${pad(i + 1)}`)).flat()

/** Column of a date in a week that starts on `weekStart` (0 Sunday, 1 Monday). */
export const weekday = (s: string, weekStart: number): number => (parse(s).getDay() - weekStart + 7) % 7

export const weekOf = (s: string, weekStart: number): string[] => {
  const first = addDays(s, -weekday(s, weekStart))
  return Array.from({ length: 7 }, (_, i) => addDays(first, i))
}

/** "Tue, Sat" for weekday numbers, in the order of the week. */
export const dayNames = (days: number[], weekStart: number): string =>
  weekOf('2027-01-13', weekStart).filter((x) => days.includes(parse(x).getDay())).map((x) => fmt(x, { weekday: 'short' })).join(', ')

/** Weeks that cover a month, including the neighbouring days that fill them. */
export const monthGrid = (month: string, weekStart: number): string[] => {
  const days = daysInMonth(month)
  const start = weekOf(days[0], weekStart)[0]
  const rows = Math.ceil((weekday(days[0], weekStart) + days.length) / 7)
  return Array.from({ length: rows * 7 }, (_, i) => addDays(start, i))
}

export const fmt = (s: string, opts: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat('en-GB', opts).format(parse(s))
export const longDate = (s: string) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' })
export const shortDate = (s: string) => fmt(s, { day: 'numeric', month: 'short' })
export const monthName = (m: string) => fmt(`${m}-01`, { month: 'long', year: 'numeric' })

export type Phase = 'sunrise' | 'day' | 'sunset' | 'night'
export const PHASES: Phase[] = ['sunrise', 'day', 'sunset', 'night']

export const phaseAt = (hour: number): Phase =>
  hour >= 5 && hour < 10 ? 'sunrise' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 21 ? 'sunset' : 'night'

export const greetingAt = (hour: number): string =>
  hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : hour >= 17 && hour < 22 ? 'Good evening' : 'Good night'
