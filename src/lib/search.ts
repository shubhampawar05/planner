import type { Tables } from '../db/types'

/** Where a result leads: a page, a whole day, or the form that edits it. */
export type Target = { hash: string } | { day: string } | { plan: Tables['plans'] } | { post: Tables['content'] }
export interface Hit { id: string; kind: string; text: string; date: string; target: Target }
type Source = { [K in 'plans' | 'todos' | 'days' | 'content' | 'goals' | 'habits' | 'transactions' | 'meals' | 'groceries' | 'reviews' | 'board']: Tables[K][] } & { repeats: Tables['todos'][] }

export const MAX_HITS = 60
/** Ignores case and accents, so "cafe" finds "Café". */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** The part of a long text around the match. */
function excerpt(text: string, q: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  const at = fold(flat).indexOf(q)
  const from = at > 50 ? at - 40 : 0
  return `${from ? '…' : ''}${flat.slice(from, from + 130)}${flat.length > from + 130 ? '…' : ''}`
}

/** Newest first, with undated things such as goals at the top. */
export function search(d: Source, query: string): Hit[] {
  const q = fold(query.replace(/\s+/g, ' ').trim())
  if (q.length < 2) return []
  const hits: Hit[] = []
  const add = (id: string, kind: string, parts: string[], date: string, target: Target) => {
    const text = parts.filter(Boolean).join(' · ')
    if (fold(text.replace(/\s+/g, ' ')).includes(q)) hits.push({ id: `${kind}:${id}`, kind, text: excerpt(text, q), date, target })
  }
  for (const x of d.goals) add(x.id, 'Goal', [x.title, x.note], '', { hash: '#/goals' })
  for (const x of d.habits) add(x.id, 'Habit', [x.name], '', { hash: '#/today' })
  for (const x of d.repeats) add(x.id, 'Repeating to-do', [x.text], '', { hash: '#/today' })
  for (const x of d.board) if (x.kind === 'note' || x.kind === 'word') add(x.id, 'Vision note', [x.text], '', { hash: '#/vision' })
  for (const x of d.groceries) add(x.id, 'Grocery', [x.text], '', { hash: '#/health' })
  for (const x of d.plans) add(x.id, 'Plan', [x.title, x.note], x.date, { plan: x })
  for (const x of d.content) add(x.id, 'Content', [x.title, x.platform, x.notes], x.date, { post: x })
  for (const x of d.todos) add(x.id, 'To-do', [x.text], x.date, { day: x.date })
  for (const x of d.days) if (x.kind === 'journal') add(x.id, 'Journal', [String(x.value)], x.date, { day: x.date })
  for (const x of d.meals) add(x.id, x.slot, [x.text], x.date, { hash: `#/health/${x.date}` })
  for (const x of d.transactions) add(x.id, x.type === 'in' ? 'Income' : 'Expense', [x.category, x.note], x.date, { hash: `#/finances/${x.date.slice(0, 7)}` })
  for (const x of d.reviews) add(x.id, 'Monthly reset', [x.value], `${x.month}-01`, { hash: `#/reset/${x.month}` })
  return hits.sort((a, b) => (a.date && b.date ? b.date.localeCompare(a.date) : a.date ? 1 : b.date ? -1 : 0))
}
