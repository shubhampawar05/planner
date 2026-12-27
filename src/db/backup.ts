import { db as defaultDb, type PlannerDB } from './db'
import { createRepo } from './repo'
import { TABLES, type Rec, type TableName } from './types'

interface Backup { app: 'life-planner'; version: 1; exportedAt: string; tables: Record<string, Rec[]> }

export async function exportBackup(db: PlannerDB = defaultDb): Promise<string> {
  const tables: Record<string, Rec[]> = {}
  for (const t of TABLES) tables[t] = (await db.rows(t).toArray()).filter((r) => !r.deleted)
  const backup: Backup = { app: 'life-planner', version: 1, exportedAt: new Date().toISOString(), tables }
  return JSON.stringify(backup)
}

type Kind = 'string' | 'number' | 'boolean'
/** Fields each table needs before a page can safely show it. */
const REQUIRED: Record<TableName, Record<string, Kind>> = {
  settings: {},
  goals: { title: 'string', note: 'string', current: 'number', target: 'number', step: 'number', unit: 'string', order: 'number' },
  habits: { name: 'string', emoji: 'string', color: 'string', order: 'number' },
  ticks: { habitId: 'string', date: 'string' },
  todos: { text: 'string', date: 'string', done: 'boolean', order: 'number' },
  days: { date: 'string', kind: 'string' },
  plans: { date: 'string', time: 'string', title: 'string', note: 'string', color: 'string' },
  workouts: { date: 'string', type: 'string', minutes: 'number' },
  meals: { date: 'string', slot: 'string', text: 'string' },
  groceries: { text: 'string', done: 'boolean', order: 'number' },
  deposits: { date: 'string', amount: 'number' },
  transactions: { date: 'string', type: 'string', amount: 'number', category: 'string', note: 'string' },
  content: { title: 'string', platform: 'string', status: 'string', date: 'string', notes: 'string', order: 'number' },
  board: { kind: 'string', photoId: 'string', text: 'string', color: 'string', x: 'number', y: 'number', w: 'number', rot: 'number', z: 'number', ratio: 'number' },
  photos: { data: 'string' },
  reviews: { month: 'string', field: 'string', value: 'string' },
}

function isValid(table: TableName, rec: unknown): rec is Rec {
  if (!rec || typeof rec !== 'object') return false
  const r = rec as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id) return false
  if (table === 'photos' && !String(r.data).startsWith('data:image/')) return false
  return Object.entries(REQUIRED[table]).every(([k, kind]) => typeof r[k] === kind)
}

export function parseBackup(text: string): Backup {
  let data: Partial<Backup>
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('This file is not a planner backup.')
  }
  if (data?.app !== 'life-planner' || data.version !== 1 || !data.tables || typeof data.tables !== 'object')
    throw new Error('This file is not a planner backup.')
  for (const t of TABLES) {
    const rows = data.tables[t] ?? []
    if (!Array.isArray(rows) || !rows.every((r) => isValid(t, r))) throw new Error(`The backup is damaged (in "${t}"). Nothing was changed.`)
  }
  return data as Backup
}

/** Replaces the planner with the backup. Written as normal edits, so it also syncs. */
export async function importBackup(text: string, db: PlannerDB = defaultDb): Promise<void> {
  const backup = parseBackup(text)
  const repo = createRepo(db)
  await db.transaction('rw', [...TABLES, 'outbox'], async () => {
    const changes: { table: TableName; rec: { id: string; deleted?: 1 } }[] = []
    for (const table of TABLES) {
      const incoming = backup.tables[table] ?? []
      const keep = new Set(incoming.map((r) => r.id))
      for (const rec of await db.rows(table).toArray()) {
        if (!rec.deleted && !keep.has(rec.id)) changes.push({ table, rec: { id: rec.id, deleted: 1 } })
      }
      for (const rec of incoming) changes.push({ table, rec })
    }
    await repo.write(changes)
  })
}
