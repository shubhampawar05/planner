import { liveQuery } from 'dexie'
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { db } from '../db/db'
import type { TableName, Tables } from '../db/types'
import { iso, phaseAt, type Phase } from '../lib/dates'
import { THEMES, type Theme } from '../lib/color'
import { goalNow } from '../lib/stats'
import type { SceneId } from '../scene/lands'

type Loaded = { [K in Exclude<TableName, 'photos'>]: Tables[K][] }
const LOADED = ['settings', 'goals', 'habits', 'ticks', 'todos', 'days', 'plans', 'workouts', 'meals', 'groceries', 'deposits', 'transactions', 'content', 'board', 'reviews'] as const

export interface SettingsShape {
  name: string
  word: string
  /** Chose to only make a vision board; the rest of setup is still to do. */
  boardOnly: boolean
  /** "mine" uses the two favourite colours; anything else is a theme id. */
  theme: string
  c1: string
  c2: string
  scene: SceneId
  phase: Phase | 'auto'
  face: string
  sound: boolean
  motion: boolean
  currency: string
  weekStart: number
  goalSleep: number
  goalSteps: number
  goalWorkouts: number
  jarName: string
  jarTarget: number
  remindPlans: boolean
  /** Minutes before a plan starts. */
  remindBefore: number
  remindHabits: boolean
  remindAt: string
  /** Days a backup was last made and last suggested. */
  lastBackup: string
  backupAsked: string
}
const DEFAULTS: SettingsShape = {
  name: '', word: '', boardOnly: false, theme: 'mine', c1: THEMES[0].c1, c2: THEMES[0].c2, scene: 'alpine', phase: 'auto', face: '', sound: true, motion: true,
  currency: 'USD', weekStart: 1, goalSleep: 8, goalSteps: 8000, goalWorkouts: 3, jarName: '', jarTarget: 0,
  remindPlans: false, remindBefore: 10, remindHabits: false, remindAt: '20:00', lastBackup: '', backupAsked: '',
}

interface Data extends Loaded {
  /** Habits in use. `allHabits` also has the archived ones, for looking back. */
  habits: Tables['habits'][]
  allHabits: Tables['habits'][]
  /** Repeating to-dos. `todos` has the one-off ones and the ticked days of these. */
  repeats: Tables['todos'][]
  get: <K extends keyof SettingsShape>(key: K) => SettingsShape[K]
  raw: (key: string) => unknown
  /** A day's mood, journal, water, sleep or steps. */
  day: (date: string, kind: Tables['days']['kind']) => number | string | undefined
}
const Ctx = createContext<Data | null>(null)
export const useData = () => useContext(Ctx)!

export function DataProvider({ children, loading, failed }: { children: ReactNode; loading: ReactNode; failed: ReactNode }) {
  const [tables, setTables] = useState<Partial<Loaded>>({})
  const [error, setError] = useState(false)
  useEffect(() => {
    const subs = LOADED.map((name) =>
      liveQuery(() => db.rows(name).toArray()).subscribe({
        next: (rows) => {
          const live = rows.filter((r) => !r.deleted) as unknown as { order?: number }[]
          if (live[0]?.order !== undefined) live.sort((a, b) => a.order! - b.order!)
          setTables((t) => ({ ...t, [name]: live }))
        },
        error: (e) => { console.error(e); setError(true) },
      }),
    )
    return () => subs.forEach((s) => s.unsubscribe())
  }, [])
  const ready = LOADED.every((n) => tables[n])
  const value = useMemo(() => {
    if (!ready) return null
    const t = tables as Loaded
    const settings = new Map(t.settings.map((s) => [s.id, s.value]))
    const days = new Map(t.days.map((d) => [d.id, d.value]))
    return {
      ...t,
      habits: t.habits.filter((h) => !h.archived),
      allHabits: t.habits,
      todos: t.todos.filter((x) => !x.every),
      repeats: t.todos.filter((x) => x.every),
      goals: t.goals.map((g) => (g.source ? { ...g, current: goalNow(g, t) } : g)),
      get: (key) => (settings.get(key) ?? DEFAULTS[key]) as never,
      raw: (key) => settings.get(key),
      day: (date, kind) => days.get(`${date}:${kind}`),
    } satisfies Data as Data
  }, [tables, ready])
  if (error) return failed
  return value ? <Ctx value={value}>{children}</Ctx> : loading
}

export function currentTheme(d: Data): Theme {
  return THEMES.find((t) => t.id === d.get('theme')) ?? { id: 'mine', name: 'My colours', c1: d.get('c1'), c2: d.get('c2') }
}

/** The current minute. Drives the clock, the scene, and everything that resets at midnight. */
const minute = () => Math.floor(Date.now() / 60_000)
const subscribeMinute = (f: () => void) => {
  const t = setInterval(f, 1000)
  document.addEventListener('visibilitychange', f)
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) }
}
export function useNow() {
  const m = useSyncExternalStore(subscribeMinute, minute)
  return useMemo(() => {
    const d = new Date(m * 60_000)
    return { minute: m, today: iso(d), hour: d.getHours(), clock: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
  }, [m])
}
export function usePhase(): Phase {
  const { hour } = useNow()
  const set = useData().get('phase')
  return set === 'auto' ? phaseAt(hour) : set
}

/* ---------- Routing: #/page, or #/page/day-or-month to open a page there ---------- */
export const PAGES = [
  { id: 'today', name: 'Today' }, { id: 'calendar', name: 'Calendar' }, { id: 'health', name: 'Health' }, { id: 'goals', name: 'Goals' },
  { id: 'finances', name: 'Finances' }, { id: 'content', name: 'Content' }, { id: 'vision', name: 'Vision board' }, { id: 'year', name: 'Year in dots' },
  { id: 'reset', name: 'Monthly reset' }, { id: 'settings', name: 'Settings' },
] as const
export type PageId = (typeof PAGES)[number]['id']
const subscribeHash = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
const readPage = () => PAGES.find((p) => p.id === location.hash.split('/')[1])?.id ?? 'today'
const readWhen = () => location.hash.split('/')[2]?.match(/^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/)?.[0] ?? ''
export const usePage = (): PageId => useSyncExternalStore(subscribeHash, readPage)
/** Finishing setup after starting with only a vision board. */
export const useSetupOpen = (): boolean => useSyncExternalStore(subscribeHash, () => location.hash === '#/setup')
/** The day or month in the address, or an empty string. */
export const useWhen = (): string => useSyncExternalStore(subscribeHash, readWhen)
