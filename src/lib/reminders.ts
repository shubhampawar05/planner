import type { Plan } from '../db/types'
import { parse } from './dates'

const startOf = (p: Plan): number => {
  const [h, m] = p.time.split(':').map(Number)
  return parse(p.date).setHours(h, m, 0, 0)
}

/** Timed plans that start within `lead` minutes and have not started yet. */
export const plansDue = (plans: Plan[], now: number, lead: number): Plan[] =>
  plans.filter((p) => p.time && startOf(p) - lead * 60_000 <= now && now <= startOf(p))
