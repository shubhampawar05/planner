import { db as defaultDb, type PlannerDB } from './db'
import { TABLES, type DayKind, type Rec, type TableName, type Tables } from './types'

/** Works on plain http too, unlike crypto.randomUUID. */
export function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('')
}

const listeners = new Set<() => void>()
/** Called after every local change, so sync can schedule itself. */
export function onLocalChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function createRepo(db: PlannerDB) {
  /** The single place records are stamped, stored and queued for sync. */
  async function write(changes: { table: TableName; rec: { id: string; deleted?: 1 } }[]): Promise<void> {
    if (!changes.length) return
    await db.transaction('rw', [...new Set(changes.map((c) => c.table)), 'outbox'], async () => {
      for (const { table, rec } of changes) {
        const prev = await db.rows(table).get(rec.id)
        const updatedAt = Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1)
        await db.rows(table).put({ ...rec, updatedAt })
        await db.outbox.put({ key: `${table}:${rec.id}`, table, id: rec.id })
      }
    })
    listeners.forEach((fn) => fn())
  }

  async function put<T extends TableName>(table: T, rec: Omit<Tables[T], 'updatedAt' | 'id'> & { id?: string }): Promise<string> {
    const id = rec.id ?? newId()
    await write([{ table, rec: { ...rec, id } }])
    return id
  }

  /** Pass a function when the new value depends on the old one, so fast taps are never lost. */
  async function patch<T extends TableName>(
    table: T,
    id: string,
    fields: Partial<Tables[T]> | ((prev: Tables[T]) => Partial<Tables[T]>),
  ): Promise<void> {
    await db.transaction('rw', table, 'outbox', async () => {
      const prev = (await db.rows(table).get(id)) as Tables[T] | undefined
      if (!prev || prev.deleted) return
      await write([{ table, rec: { ...prev, ...(typeof fields === 'function' ? fields(prev) : fields), id } }])
    })
  }

  /** Changes several records together. Ones deleted meanwhile stay deleted. */
  async function patchAll<T extends TableName>(table: T, changes: { id: string; fields: Partial<Tables[T]> }[]): Promise<void> {
    await db.transaction('rw', table, 'outbox', async () => {
      const prev = await db.rows(table).bulkGet(changes.map((c) => c.id))
      await write(changes.flatMap(({ fields }, i) => (prev[i] && !prev[i].deleted ? [{ table, rec: { ...prev[i], ...fields, id: prev[i].id } }] : [])))
    })
  }

  /** Marks records deleted and returns a function that brings them back. */
  async function remove(...targets: { table: TableName; ids: string[] }[]): Promise<() => Promise<void>> {
    const before: { table: TableName; rec: Rec }[] = []
    for (const { table, ids } of targets) {
      for (const rec of await db.rows(table).bulkGet(ids)) {
        if (rec && !rec.deleted) before.push({ table, rec })
      }
    }
    await write(before.map(({ table, rec }) => ({ table, rec: { id: rec.id, deleted: 1 as const } })))
    return () => write(before)
  }

  const setSetting = (key: string, value: unknown) => write([{ table: 'settings', rec: { id: key, value } as { id: string } }])

  const setDay = (date: string, kind: DayKind, value: number | string | null) => {
    const id = `${date}:${kind}`
    return value === null || value === ''
      ? write([{ table: 'days', rec: { id, deleted: 1 } }])
      : write([{ table: 'days', rec: { id, date, kind, value } as { id: string } }])
  }

  /** Adds to a day's number atomically, so fast taps are never lost. */
  async function bumpDay(date: string, kind: DayKind, by: number, max = Infinity): Promise<number> {
    let next = 0
    await db.transaction('rw', 'days', 'outbox', async () => {
      const prev = (await db.rows('days').get(`${date}:${kind}`)) as Tables['days'] | undefined
      const current = prev && !prev.deleted ? Number(prev.value) : 0
      next = Math.min(max, Math.max(0, current + by))
      if (next !== current) await setDay(date, kind, next || null)
    })
    return next
  }

  async function toggleTick(habitId: string, date: string): Promise<boolean> {
    const id = `${habitId}:${date}`
    let on = false
    await db.transaction('rw', 'ticks', 'outbox', async () => {
      const prev = await db.rows('ticks').get(id)
      on = !prev || !!prev.deleted
      const rec: { id: string; deleted?: 1 } = on ? ({ id, habitId, date } as { id: string }) : { id, deleted: 1 }
      await write([{ table: 'ticks', rec }])
    })
    return on
  }

  /** Ticks or unticks one day of a repeating to-do, which is stored from its first tick on. */
  async function toggleRepeat(repeatId: string, date: string): Promise<void> {
    const id = `${repeatId}:${date}`
    await db.transaction('rw', 'todos', 'outbox', async () => {
      const [prev, rule] = (await db.rows('todos').bulkGet([id, repeatId])) as (Tables['todos'] | undefined)[]
      if (prev && !prev.deleted) return patch('todos', id, (t) => ({ done: !t.done }))
      if (rule && !rule.deleted) await put('todos', { id, text: rule.text, date, done: true, order: rule.order, repeatId })
    })
  }

  /** Clears this device. Synced copies elsewhere are not touched. */
  async function wipe(): Promise<void> {
    await db.transaction('rw', db.tables, async () => {
      for (const t of db.tables) await t.clear()
    })
  }

  /** Queues every record, used when a device first turns sync on. */
  async function queueAll(): Promise<void> {
    await db.transaction('rw', [...TABLES, 'outbox'], async () => {
      for (const table of TABLES) {
        const ids = await db.rows(table).toCollection().primaryKeys()
        await db.outbox.bulkPut(ids.map((id) => ({ key: `${table}:${id}`, table, id })))
      }
    })
  }

  return { write, put, patch, patchAll, remove, setSetting, setDay, bumpDay, toggleTick, toggleRepeat, wipe, queueAll }
}

export const repo = createRepo(defaultDb)
